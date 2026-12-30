// Where a Job becomes bytes — the seam between T21's protocol and the stages that do the work.
//
// Technical Design §4.2: "A job declares its stages and the worker executes them in order." For a
// still JPEG, WebP or AVIF output that order is decode (with orientation, T23), edit (T24), resize
// (T25), encode (T26). Still PNG shares the first three and then takes §4.2's own row — quantize,
// optimise, compare against lossless (T27) — which is `stages/png.ts`.
//
// An **animated** source takes §4.2's other two rows (T29): `decode-frames`, `edit-frames`,
// `resize-frames`, then animated WebP through ImageMagick or APNG through UPNG and apng-optimizer.
// The shape is the same as the still chain and deliberately so — the per-frame stages are the still
// stages mapped over an `Animation`, which is what keeps the two from growing separate copies of the
// resize and edit arithmetic.
//
// **GIF takes one row for both** (T28): `stages/gif.ts` writes the file through ImageMagick and
// compresses it with gifsicle (R-Q8), and a still image reaches it as an animation of one frame, so
// the still and animated GIF paths are the same code rather than two that drift.
//
// **A size target (T30) is the same chain with the encoder run several times** (§7.5): `stages/size.ts`
// walks the quality slider, and each probe is the whole encode stage the quality path would have run,
// so R-Q6, R-Q11, R-Q14 and R-Q15 all still hold under a target. Decode, edit and resize happen once,
// before the search, because none of them depends on quality. R-Q2's Original-size shortcut is
// decided before any of that; a no-op Fit-within/fixed-edge rule is proved immediately after decode.
// In either case an image already under the target that the job asks nothing else of is not edited,
// resized or re-encoded. PNG/APNG bytes still receive their lossless raw-byte optimisation pass.
//
// The codec load stays first, ahead of every check (T22): §5.2's "a worker that needs a module it
// has not loaded loads it and then proceeds" is keyed off the job's resolved settings, and
// `tests/e2e/codecs.spec.ts` observes that load for formats that are not implemented yet.
//
// Each stage consumes the frame it is given, and no reference to an earlier frame is kept here
// (T24's memory note): a 50 MP decode is 200 MB, and a caller still holding it doubles the peak.

import { ensureCodecsForJob } from './codecs/loader'
import type { JobResult, OutputJobResult } from './protocol'
import { applyEditFrames, applyResizeFrames, decodeAnimation } from './stages/animation'
import { RawTooLargeError, readDrawable } from './codecs/raw'
import { encodeAnimatedWebp, encodeApng } from './stages/animation-encode'
import { DecodeError, decodeFrame } from './stages/decode'
import { applyEdit } from './stages/edit'
import { applyFaceMask, toMaskBoxes } from './stages/mask'
import type { Frame } from './stages/frame'
import { UnsupportedColourError, encodeFrame } from './stages/encode'
import { unsupportedColour } from './stages/encode-plan'
import type { ColourFormat } from './stages/encode-plan'
import { singleFrameAnimation } from './stages/frame'
import { encodeGif } from './stages/gif'
import { encodePng } from './stages/png'
import { optimisePngBytesKeepingSmaller } from './stages/png-optimise'
import { planOutputSelection } from './stages/output-selection'
import { applyResize } from './stages/resize'
import { encodeAnimatedToSize, encodeStillAtSlider, encodeStillToSize } from './stages/size'
import type { AnimatedFormat } from './stages/size'
import {
  DIMENSION_RECOVERY_MIN_SLIDER,
  searchSmallerDimensions,
} from './stages/dimension-recovery-plan'
import { requestIsSatisfiedBySource } from '@/domain/job'
import { geometryEdit, trailingResizeOp } from '@/domain/edit'
import type {
  Caveat,
  DetectFacesJob,
  DimensionRecoveryJob,
  EncodableFormat,
  Job,
  JpegRecoveryJob,
  NormalisedRect,
  OriginalKeptReason,
  PipelineJob,
  ResolvedSettings,
} from '@/domain/types'

export class JobExecutionError extends Error {
  constructor(readonly detail: string) {
    super(detail)
    this.name = 'JobExecutionError'
  }
}

async function decodeSource(source: Uint8Array) {
  try {
    return await decodeFrame(source)
  } catch (error) {
    // An allocation failure is still out-of-memory; anything else ImageMagick raises while reading
    // the source (a corrupt or truncated file) is a decode failure, not an encode one.
    if (
      error instanceof RangeError ||
      error instanceof DecodeError ||
      error instanceof RawTooLargeError
    ) {
      throw error
    }

    throw new DecodeError(error instanceof Error ? error.message : String(error))
  }
}

/** The detector is imported on first use, so a session that never hides faces never fetches it. */
async function findMaskBoxes(frame: Frame): Promise<NormalisedRect[]> {
  const { detectFaces } = await import('./stages/faces')
  const faces = await detectFaces({ data: frame.pixels, width: frame.width, height: frame.height })
  return toMaskBoxes(faces, frame.width, frame.height)
}

/**
 * Hide Faces, on the decoded frame before any edit, so the boxes stay in source coordinates. Boxes
 * normally arrive with the job; without them the worker detects here rather than ever writing an
 * unmasked face.
 */
async function maskFaces(
  frame: Frame,
  settings: ResolvedSettings,
  stored: NormalisedRect[] | undefined,
): Promise<NormalisedRect[] | undefined> {
  if (settings.faceMask === undefined) return stored

  const faces = stored ?? (await findMaskBoxes(frame))
  applyFaceMask(frame, faces, settings.faceMask)
  return faces
}

/** Carried on the job's own caveats so every output branch, pass-through included, reports it. */
function withNoFacesCaveat(job: Job): Job {
  return job.settings.faceMask !== undefined && job.faces?.length === 0 && !job.facesEdited
    ? { ...job, caveats: [...(job.caveats ?? []), { kind: 'no-faces-found' }] }
    : job
}

/** Every output returns the boxes it was masked with, so a caller that sent none can store them. */
function facesOf(job: Job): Pick<OutputJobResult, 'faces'> {
  return job.settings.faceMask !== undefined && job.faces !== undefined ? { faces: job.faces } : {}
}

async function executeDetectFaces(job: DetectFacesJob): Promise<JobResult> {
  const frame = await decodeSource(job.source)
  const { detectCandidates } = await import('./stages/faces')
  const image = { data: frame.pixels, width: frame.width, height: frame.height }
  return {
    kind: 'face-candidates',
    candidates: await detectCandidates(image, job.rotations),
    width: frame.width,
    height: frame.height,
  }
}

function caveatsForRun(job: Job, stage: Caveat[]): Caveat[] {
  return job.intent === 'run' ? [...(job.caveats ?? []), ...stage] : []
}

/** R-Q2's source-side result, shared by the pre-decode and decoded-dimension shortcuts. */
async function sourceOutput(job: Job, reason: OriginalKeptReason): Promise<OutputJobResult> {
  const bytes =
    job.settings.format === 'png' ? await optimisePngBytesKeepingSmaller(job.source) : job.source
  const originalKept = bytes === job.source

  return {
    kind: 'output',
    bytes,
    format: job.settings.format,
    selection: originalKept ? { kind: 'original', reason } : { kind: 'optimized-original' },
    caveats: caveatsForRun(job, originalKept ? [{ kind: 'original-kept', reason }] : []),
    ...facesOf(job),
  }
}

/**
 * R-X24/R-X45's one shared final decision. It runs after a format has selected its own best
 * encoded candidate, so WebP/PNG/GIF's internal comparisons cannot drift from Preview or run.
 */
async function selectOutput(
  job: Job,
  encoded: Uint8Array,
  format: EncodableFormat,
  sourceSatisfiesRequest: boolean,
  stageCaveats: Caveat[],
): Promise<OutputJobResult> {
  const sameFormat = format === job.settings.sourceFormat
  const plan = planOutputSelection({
    sourceBytes: job.source.byteLength,
    encodedBytes: encoded.byteLength,
    sameFormat,
    sourceSatisfiesRequest,
  })

  // PNG/APNG's eligible source candidate receives the same lossless raw-byte optimisation as every
  // PNG output, then competes with the encoded candidate directly. It may win even when the encoded
  // file is smaller than the unoptimised source.
  if (sameFormat && sourceSatisfiesRequest && format === 'png') {
    const sourceCandidate = await optimisePngBytesKeepingSmaller(job.source)

    if (sourceCandidate.byteLength <= encoded.byteLength) {
      const originalKept = sourceCandidate === job.source
      const reason: OriginalKeptReason = 'encoded-not-smaller'

      return {
        kind: 'output',
        bytes: sourceCandidate,
        format,
        selection: originalKept ? { kind: 'original', reason } : { kind: 'optimized-original' },
        caveats: caveatsForRun(job, originalKept ? [{ kind: 'original-kept', reason }] : []),
        ...facesOf(job),
      }
    }
  }

  if (plan === 'source') {
    const reason: OriginalKeptReason = 'encoded-not-smaller'

    return {
      kind: 'output',
      bytes: job.source,
      format,
      selection: { kind: 'original', reason },
      caveats: caveatsForRun(job, [{ kind: 'original-kept', reason }]),
      ...facesOf(job),
    }
  }

  const largerThanInput =
    plan === 'encoded-larger'
      ? ([
          {
            kind: 'output-larger-than-input',
            inputBytes: job.source.byteLength,
            outputBytes: encoded.byteLength,
          },
        ] as const)
      : []

  return {
    kind: 'output',
    bytes: encoded,
    format,
    selection: { kind: 'encoded' },
    caveats: caveatsForRun(job, [...stageCaveats, ...largerThanInput]),
    ...facesOf(job),
  }
}

export async function executeJob(request: Job): Promise<JobResult> {
  let job = withNoFacesCaveat(request)
  const { settings } = job

  await ensureCodecsForJob(settings)

  // R-Q2, before anything is decoded: an image already smaller than the target is passed through
  // rather than re-encoded up to it, and the tool never increases a file's size to meet a target.
  // PNG is the one deliberate exception to byte-for-byte pass-through: its source bytes receive a
  // lossless oxipng pass, and the smaller of that result and the original is returned. This applies
  // to both a literal PNG selection and "Don't change", since both resolve to `format: 'png'` here.
  // Only when the job asks nothing else of it — R-X45's test, in `requestIsSatisfiedBySource` —
  // because returning the original when a resize or a format change was asked for returns the wrong
  // file. Both direct pass-through and lossless PNG recompression preserve whatever metadata the
  // source carried, exactly as R-X24's substitution does.
  if (
    settings.quality.kind === 'size' &&
    job.source.byteLength <= settings.quality.targetBytes &&
    requestIsSatisfiedBySource(settings, job.edit, null, job.faces)
  ) {
    return await sourceOutput(job, 'already-within-size-target')
  }

  if (settings.isAnimated) {
    return await executeAnimated(job, settings.format)
  }

  const frame = await decodeSource(job.source)
  const faces = await maskFaces(frame, settings, job.faces)
  if (job.faces === undefined && faces !== undefined) job = withNoFacesCaveat({ ...job, faces })
  const sourceSatisfiesRequest = requestIsSatisfiedBySource(
    settings,
    job.edit,
    { width: frame.width, height: frame.height },
    faces,
  )

  // A non-Original dimension rule needs the decoded, EXIF-corrected size before we can prove it is
  // a no-op. Once proven, R-Q2 takes the same source shortcut as the pre-decode Original path.
  if (
    settings.quality.kind === 'size' &&
    job.source.byteLength <= settings.quality.targetBytes &&
    sourceSatisfiesRequest
  ) {
    return await sourceOutput(job, 'already-within-size-target')
  }

  // Checked here rather than at the encoder: the colour is known as soon as the frame exists, and a
  // job that cannot be encoded should not pay for an edit and a resize first.
  const unsupported = unsupportedColour(frame.colour, settings.format)

  if (unsupported !== null) {
    throw new UnsupportedColourError(unsupported)
  }

  const edited = applyEdit(frame, geometryEdit(job.edit), settings.alpha)
  const recovered = trailingResizeOp(job.edit?.ops ?? [])
  const dimension =
    recovered === null
      ? settings.dimension
      : ({ kind: 'exact', width: recovered.width, height: recovered.height } as const)
  const resized = await applyResize(edited.frame, dimension)

  // §7.5: the same encoders, run up to eight times over the slider. Ahead of the per-format branches
  // because the search covers all five still formats, including the two that have their own stage.
  if (settings.quality.kind === 'size') {
    const searched = await encodeStillToSize(resized, settings.format, settings.quality.targetBytes)

    if (searched.kind === 'unreachable') {
      return {
        kind: 'size-target-unreachable',
        targetBytes: settings.quality.targetBytes,
        achievedBytes: searched.bytes.byteLength,
        format: settings.format,
        width: resized.width,
        height: resized.height,
      }
    }

    return await selectOutput(job, searched.bytes, settings.format, sourceSatisfiesRequest, [
      ...edited.caveats,
      ...searched.caveats,
    ])
  }

  if (settings.format === 'png') {
    const encoded = await encodePng(resized, settings.quality)

    return await selectOutput(job, encoded.bytes, 'png', sourceSatisfiesRequest, [
      ...edited.caveats,
      ...encoded.caveats,
    ])
  }

  // A still GIF is an animation of one frame (R-Q8 and §4.2 give GIF one row, not two) — see
  // `singleFrameAnimation`.
  if (settings.format === 'gif') {
    const encoded = await encodeGif(singleFrameAnimation(resized), settings.quality)

    return await selectOutput(job, encoded.bytes, 'gif', sourceSatisfiesRequest, [
      ...edited.caveats,
      ...encoded.caveats,
    ])
  }

  const encoded = await encodeFrame(resized, settings.format, settings.quality)

  return await selectOutput(job, encoded.bytes, settings.format, sourceSatisfiesRequest, [
    ...edited.caveats,
  ])
}

async function executeJpegRecovery(job: JpegRecoveryJob): Promise<JobResult> {
  const result = await executeJob({
    ...job,
    kind: 'encode',
    intent: 'run',
  })

  if (result.kind !== 'output') {
    return { kind: 'jpeg-recovery', suggestion: null }
  }

  const flattened = result.caveats.find(
    (caveat): caveat is Extract<Caveat, { kind: 'transparency-flattened' }> =>
      caveat.kind === 'transparency-flattened',
  )

  return {
    kind: 'jpeg-recovery',
    suggestion: {
      outputBytes: result.bytes.byteLength,
      flattenedFill: flattened?.fill ?? null,
    },
  }
}

async function executeDimensionRecovery(job: DimensionRecoveryJob): Promise<JobResult> {
  if (job.settings.isAnimated) {
    return { kind: 'dimension-recovery', suggestion: null }
  }

  await ensureCodecsForJob(job.settings)
  const frame = await decodeSource(job.source)
  const unsupported = unsupportedColour(frame.colour, job.settings.format)

  if (unsupported !== null) {
    throw new UnsupportedColourError(unsupported)
  }

  await maskFaces(frame, job.settings, job.faces)
  const edited = applyEdit(frame, geometryEdit(job.edit), job.settings.alpha)
  const fit = await searchSmallerDimensions(
    {
      current: { width: job.width, height: job.height },
      targetBytes: job.targetBytes,
      achievedBytes: job.achievedBytes,
    },
    async (size) => {
      const resized = await applyResize(edited.frame, { kind: 'exact', ...size })
      const encoded = await encodeStillAtSlider(
        resized,
        job.settings.format,
        DIMENSION_RECOVERY_MIN_SLIDER,
      )

      return encoded.bytes.byteLength
    },
  )

  if (fit === null) {
    return { kind: 'dimension-recovery', suggestion: null }
  }

  const resized = await applyResize(edited.frame, {
    kind: 'exact',
    width: fit.width,
    height: fit.height,
  })
  const final = await encodeStillToSize(
    resized,
    job.settings.format,
    job.targetBytes,
    DIMENSION_RECOVERY_MIN_SLIDER,
  )

  return final.kind === 'fit'
    ? {
        kind: 'dimension-recovery',
        suggestion: {
          outputBytes: final.bytes.byteLength,
          width: fit.width,
          height: fit.height,
          probes: fit.probes.length,
        },
      }
    : { kind: 'dimension-recovery', suggestion: null }
}

/** Dispatches the ordinary encode, the two Preview-only recovery operations and the face scan. */
export async function executePipelineJob(job: PipelineJob): Promise<JobResult> {
  switch (job.kind) {
    case 'jpeg-recovery':
      return await executeJpegRecovery(job)
    case 'dimension-recovery':
      return await executeDimensionRecovery(job)
    case 'detect-faces':
      return await executeDetectFaces(job)
    case 'drawable':
      return { kind: 'drawable', blob: await readDrawable(job.source) }
    default:
      return await executeJob(job)
  }
}

/**
 * Which container the colour has to fit into, for a format that is about to be written animated.
 *
 * WebP is the fallback rather than a `never` check because `resolveFormat` has already substituted
 * it for the formats that cannot animate, so anything not named here is already WebP.
 */
function animatedColourFormat(format: EncodableFormat): ColourFormat {
  return format === 'png' || format === 'gif' ? format : 'webp'
}

/**
 * §4.2's `decode-frames` / `edit-frames` / `resize-frames` chain, then an animated encoder.
 *
 * `edit` is passed through rather than dropped, so that `applyEditFrames` can refuse it: R-C6 and
 * R-C16 remove the Edit action for an animated image, and an edit reaching here is an upstream bug
 * that should say so rather than be silently discarded.
 *
 * WebP, PNG and GIF arrive. JPEG and AVIF cannot animate and `resolveFormat` has already substituted
 * WebP for them (R-F6), carrying its own `animation-substituted` caveat.
 */
async function executeAnimated(job: Job, format: EncodableFormat): Promise<JobResult> {
  const { settings } = job

  // Checked before the decode rather than after the three per-frame stages, so that a format with no
  // animated path costs nothing. JPEG and AVIF are the only two, and `resolveFormat` has already
  // substituted WebP for them (R-F6), so this is a statement about an upstream bug.
  if (format !== 'png' && format !== 'gif' && format !== 'webp') {
    throw new JobExecutionError(`animated ${format} output is not a path this build has`)
  }

  const animated: AnimatedFormat = format

  const animation = await decodeAnimation(job.source).catch((error: unknown) => {
    // An allocation failure is still out-of-memory; `decodeAnimation` already reports a damaged
    // container as a `DecodeError`, so anything else here is the decode failing for a reason it did
    // not anticipate.
    if (error instanceof RangeError || error instanceof DecodeError) {
      throw error
    }

    throw new DecodeError(error instanceof Error ? error.message : String(error))
  })

  const first = animation.frames[0]

  if (first === undefined) {
    throw new DecodeError('decoded animation has no frames')
  }

  const sourceSatisfiesRequest = requestIsSatisfiedBySource(settings, job.edit, {
    width: first.width,
    height: first.height,
  })

  if (
    settings.quality.kind === 'size' &&
    job.source.byteLength <= settings.quality.targetBytes &&
    sourceSatisfiesRequest
  ) {
    return await sourceOutput(job, 'already-within-size-target')
  }

  // Checked as soon as the colour is known, before the edit and resize that would be thrown away.
  const unsupported = unsupportedColour(first.colour, animatedColourFormat(format))

  if (unsupported !== null) {
    throw new UnsupportedColourError(unsupported)
  }

  const edited = applyEditFrames(animation, job.edit, settings.alpha)
  const resized = await applyResizeFrames(edited.animation, settings.dimension)

  // §7.5, and the expensive half of it: every probe re-encodes every frame. R-Q10 forbids the other
  // lever — no frame is ever dropped to hit a target — and an animated PNG has no quality axis at
  // all (R-Q15), so its search is one encode. See `encodeAnimatedToSize`.
  if (settings.quality.kind === 'size') {
    const searched = await encodeAnimatedToSize(resized, animated, settings.quality.targetBytes)

    if (searched.kind === 'unreachable') {
      const outputFrame = resized.frames[0]!

      return {
        kind: 'size-target-unreachable',
        targetBytes: settings.quality.targetBytes,
        achievedBytes: searched.bytes.byteLength,
        format: animated,
        width: outputFrame.width,
        height: outputFrame.height,
      }
    }

    return await selectOutput(job, searched.bytes, animated, sourceSatisfiesRequest, [
      ...edited.caveats,
      ...searched.caveats,
    ])
  }

  if (format === 'png') {
    // `settings.quality` deliberately does not reach this encoder: animated PNG is always written
    // losslessly, because apng-optimizer's quality parameter is a request it neither honours nor
    // reports on, so a floor cannot be guaranteed the way R-Q11 guarantees one for still PNG. See
    // `encodeApng`. The still path below still reads quality in full.
    const encoded = await encodeApng(resized)

    return await selectOutput(job, encoded.bytes, 'png', sourceSatisfiesRequest, [
      ...edited.caveats,
      ...encoded.caveats,
    ])
  }

  if (format === 'gif') {
    const encoded = await encodeGif(resized, settings.quality)

    return await selectOutput(job, encoded.bytes, 'gif', sourceSatisfiesRequest, [
      ...edited.caveats,
      ...encoded.caveats,
    ])
  }

  const encoded = await encodeAnimatedWebp(resized, settings.quality)

  return await selectOutput(job, encoded.bytes, 'webp', sourceSatisfiesRequest, [
    ...edited.caveats,
    ...encoded.caveats,
  ])
}
