import { hasCropOp, resolveEditedSize, trailingResizeOp, type PixelSize } from './edit'
import { needsResize, resolveResizedSize } from './dimension'
import { resolveFormat, supportsAlpha, type FormatSetting, type FormatResolution } from './format'
import type {
  Caveat,
  EditRecord,
  EncodableFormat,
  FaceMaskStyle,
  Format,
  ImageRecord,
  NormalisedRect,
  BatchDimension,
  ResolvedDimension,
  ResolvedQuality,
  ResolvedSettings,
  Rgba,
} from './types'

export type QualitySetting =
  { kind: 'quality'; value: number } | { kind: 'size'; targetBytes: number }

export interface BatchSettings {
  quality: QualitySetting
  dimension: BatchDimension
  format: FormatSetting
  /** What an animated source does when the chosen format cannot animate: WebP, or its first frame. */
  animatedAsWebp: boolean
  /** Hide Faces under Additional options. Animated sources ignore it. */
  hideFaces: HideFacesSetting
}

export type HideFacesSetting = 'off' | FaceMaskStyle

/** Familiar lower output edges offered beside a measured dimension recovery, smallest first. */
export const RECOVERY_STANDARD_EDGES = [
  240, 360, 480, 640, 720, 800, 1024, 1080, 1280, 1440, 1600, 1920, 2048, 2160, 2560, 2880, 3200,
  3840, 4096,
] as const

/** Maps a verified exact recovery size back onto the user's batch-facing dimension mode. */
export function dimensionSettingForRecovery(
  current: BatchDimension,
  size: PixelSize,
): BatchDimension {
  switch (current.kind) {
    case 'fixed-width':
      return { kind: 'fixed-width', pixels: size.width }
    case 'fixed-height':
      return { kind: 'fixed-height', pixels: size.height }
    case 'fit-long-edge':
    case 'original':
      return { kind: 'fit-long-edge', pixels: Math.max(size.width, size.height) }
  }
}

/**
 * Derives one free lower-dimension choice from a verified recovery size. It performs no encode:
 * applying the choice runs the ordinary hard-ceiling Preview pipeline, which remains authoritative.
 *
 * Fixed width/height keep their user-selected axis. Exact post-edit recovery uses the long edge so
 * the trailing resize remains a uniform scale of the edited composition.
 */
export function standardSmallerRecoveryDimensions(
  current: BatchDimension,
  verified: PixelSize,
  exactPostEdit = false,
): PixelSize | null {
  const axis = exactPostEdit
    ? 'long-edge'
    : current.kind === 'fixed-width'
      ? 'width'
      : current.kind === 'fixed-height'
        ? 'height'
        : 'long-edge'
  const controlledEdge =
    axis === 'width'
      ? verified.width
      : axis === 'height'
        ? verified.height
        : Math.max(verified.width, verified.height)

  let standardEdge: number | null = null
  for (const edge of RECOVERY_STANDARD_EDGES) {
    if (edge >= controlledEdge) break
    standardEdge = edge
  }

  if (standardEdge === null) return null

  const scale = standardEdge / controlledEdge

  if (axis === 'width') {
    return {
      width: standardEdge,
      height: Math.max(1, Math.round(verified.height * scale)),
    }
  }

  if (axis === 'height') {
    return {
      width: Math.max(1, Math.round(verified.width * scale)),
      height: standardEdge,
    }
  }

  return verified.width >= verified.height
    ? { width: standardEdge, height: Math.max(1, Math.round(verified.height * scale)) }
    : { width: Math.max(1, Math.round(verified.width * scale)), height: standardEdge }
}

export interface SettingsImage {
  sourceFormat: Format
  isAnimated: boolean
  edit: EditRecord | null
}

export type SettingsResolution =
  | {
      kind: 'resolved'
      settings: ResolvedSettings
      caveats: Caveat[]
    }
  | Extract<FormatResolution, { kind: 'rejected' }>

const OPAQUE_WHITE = { r: 255, g: 255, b: 255, a: 1 } as const satisfies Rgba

/** The lowest position the quality slider offers (Functional Design §4.1). */
export const QUALITY_SLIDER_MIN = 10
/** The highest position the quality slider offers (Functional Design §4.1). */
export const QUALITY_SLIDER_MAX = 100

/**
 * One slider position, mapped onto what the chosen format's encoder is actually asked for
 * (Functional Design §7.1, R-Q5, R-Q11, R-Q12; Technical Design §7.4).
 *
 * Exported because the size-target search (T30) walks the slider itself: it encodes at a position,
 * measures, and moves. That search has to produce exactly the file the same slider position would
 * have produced in quality mode, so it maps through this function rather than carrying a second
 * copy of R-Q11's rescale and R-Q12's lossless point.
 *
 * The PNG value is deliberately *not* rounded here — see `png-plan.ts`'s `quantizerSettings`.
 */
export function qualityForSlider(
  slider: number,
  format: ResolvedSettings['format'],
): Extract<ResolvedQuality, { kind: 'quality' }> {
  if (format === 'png') {
    const value = 70 + ((slider - 10) * 30) / 90

    return { kind: 'quality', value, lossless: value >= 95 }
  }

  return {
    kind: 'quality',
    value: slider,
    lossless: format !== 'jpeg' && slider > 95,
  }
}

function resolveQuality(
  setting: QualitySetting,
  format: ResolvedSettings['format'],
): ResolvedQuality {
  if (setting.kind === 'size') {
    return setting
  }

  return qualityForSlider(setting.value, format)
}

function resolveDimension(dimension: BatchDimension, edit: EditRecord | null): ResolvedDimension {
  const recovered = trailingResizeOp(edit?.ops ?? [])

  if (recovered !== null) {
    return { kind: 'exact', width: recovered.width, height: recovered.height }
  }

  return edit !== null && hasCropOp(edit.ops) ? { kind: 'original' } : dimension
}

function cropBackground(edit: EditRecord | null): Rgba | null {
  if (edit === null) {
    return null
  }

  for (let index = edit.ops.length - 1; index >= 0; index -= 1) {
    const op = edit.ops[index]

    if (op?.kind === 'crop') {
      return op.background
    }
  }

  return null
}

function opaque(background: Rgba): Rgba {
  return { ...background, a: 1 }
}

/** Resolves batch-wide controls into the settings used for one image job. */
export function resolveSettings(image: SettingsImage, batch: BatchSettings): SettingsResolution {
  const format = resolveFormat(
    image.sourceFormat,
    image.isAnimated,
    batch.format,
    batch.animatedAsWebp,
  )

  if (format.kind === 'rejected') {
    return format
  }

  const background = cropBackground(image.edit)

  return {
    kind: 'resolved',
    settings: {
      quality: resolveQuality(batch.quality, format.format),
      dimension: resolveDimension(batch.dimension, image.edit),
      format: format.format,
      sourceFormat: image.sourceFormat,
      isAnimated: format.isAnimated,
      alpha: supportsAlpha(format.format)
        ? { kind: 'preserve' }
        : { kind: 'flatten', background: opaque(background ?? OPAQUE_WHITE) },
      // Keyed on the source, not the output: an animated source saved as its first frame is still
      // left unmasked, so the option has one rule the panel's note can state.
      ...(batch.hideFaces !== 'off' && !image.isAnimated ? { faceMask: batch.hideFaces } : {}),
    },
    caveats: format.caveats,
  }
}

/** What the batch format does to an animated source whose own format cannot be kept as animated. */
export type AnimationOutcome = 'webp' | 'first-frame'

/**
 * The format-driven fate of one image's animation, or `null` when the format leaves it alone (a still
 * source, or an animated source written as GIF, PNG or WebP). Shared by the gallery badge, the side
 * panel hint and the Preview transform line so the three cannot disagree.
 */
export function animationOutcome(
  image: Pick<SettingsImage, 'sourceFormat' | 'isAnimated'>,
  batch: BatchSettings,
): AnimationOutcome | null {
  if (!image.isAnimated) {
    return null
  }

  const resolution = resolveFormat(
    image.sourceFormat,
    image.isAnimated,
    batch.format,
    batch.animatedAsWebp,
  )

  if (resolution.kind !== 'resolved') {
    return null
  }

  if (resolution.caveats.some((caveat) => caveat.kind === 'animation-flattened')) {
    return 'first-frame'
  }

  return resolution.caveats.some((caveat) => caveat.kind === 'animation-substituted')
    ? 'webp'
    : null
}

/**
 * Whether the source file already *is* what the job asks for. A decoded `sourceSize` lets no-op
 * Fit within/fixed-edge rules qualify; `null` is the pre-decode R-Q2 fast path, where only the
 * explicit Original dimension can be proven safe.
 *
 * This is R-X45's test, shared by R-Q2 and R-X24: the original may only be returned when
 * returning it gives the user what they asked for. A format change, an actual dimension change, a
 * rotation or a crop all mean the source does not satisfy the request, however small it is, and
 * the search runs normally. So does a face to hide: returning the unmasked source would undo the
 * mask. Under Hide Faces only a scan that found nothing (`faces` empty) leaves the source eligible.
 *
 * It lives here rather than in the pipeline so both decisions use the same definition.
 */
export function requestIsSatisfiedBySource(
  settings: ResolvedSettings,
  edit: EditRecord | null,
  sourceSize: PixelSize | null,
  faces?: readonly NormalisedRect[],
): boolean {
  return (
    settings.format === settings.sourceFormat &&
    edit === null &&
    (settings.faceMask === undefined || faces?.length === 0) &&
    (settings.dimension.kind === 'original' ||
      (sourceSize !== null && !needsResize(sourceSize, settings.dimension)))
  )
}

/**
 * The primary action's facts-only meta line (Functional Design R-A2, R-F4; Technical Design §4.1).
 * A multi-image batch never resolves a single output format, so its label names the *setting*
 * ("original" under "Don't change", per R-F4's literal wording, unconditional on batch size —
 * otherwise the batch format the user picked). A single image's label instead goes through
 * `resolveFormat` so an R-F2 fallback (unencodable input to JPEG) or an R-F6 animated substitution
 * shows the real output format rather than the raw setting — except under "Don't change" itself,
 * where R-F4 still applies and no concrete format is named even though one is resolvable.
 */
export type PrimaryActionSummary =
  | { kind: 'empty' }
  | { kind: 'multi'; count: number; formatLabel: 'original' | EncodableFormat }
  | { kind: 'single'; formatLabel: 'original' | EncodableFormat; dimensions: PixelSize | null }

/**
 * The output size a single image would produce, for display only (never encoded from this). Crop
 * overrides the batch dimension rule and supplies its own size (R-D1); a rotation-only edit still
 * follows the batch rule, applied to the rotated size (R-D4). `null` when the source's own
 * dimensions haven't been probed yet (`ImageRecord.width`/`height` still 0, `imageMeta.ts`'s same
 * "pending" convention) — the meta line omits the figure rather than inventing one.
 *
 * Exported since T36: the Preview transform line (R-P's `abc.jpeg 1000×1000 → abc.webp 500×500`)
 * shows the same figure for the same image, and two copies of R-D1/R-D4 are two places to get the
 * crop override wrong. The size is for display only — nothing is ever encoded from it.
 */
export function singleImageDimensions(
  image: ImageRecord,
  dimension: BatchDimension,
): PixelSize | null {
  if (image.width === 0 || image.height === 0) {
    return null
  }

  const ops = image.edit?.ops ?? []
  const edited = resolveEditedSize({ width: image.width, height: image.height }, ops)

  return hasCropOp(ops) ? edited : resolveResizedSize(edited, dimension)
}

export function describePrimaryActionOutput(
  images: readonly ImageRecord[],
  batch: BatchSettings,
): PrimaryActionSummary {
  if (images.length === 0) {
    return { kind: 'empty' }
  }

  if (images.length > 1) {
    return {
      kind: 'multi',
      count: images.length,
      formatLabel: batch.format === 'dont-change' ? 'original' : batch.format,
    }
  }

  const image = images[0]!
  const dimensions = singleImageDimensions(image, batch.dimension)

  if (batch.format === 'dont-change') {
    return { kind: 'single', formatLabel: 'original', dimensions }
  }

  const resolution = resolveFormat(
    image.sourceFormat,
    image.isAnimated,
    batch.format,
    batch.animatedAsWebp,
  )

  return {
    kind: 'single',
    // A rejected resolution (today, only an animated-AVIF source classify() hasn't filtered out
    // yet — R-F8's selection-time rejection is T39's) has no resolved format to name; fall back to
    // the raw setting rather than fabricating one.
    formatLabel: resolution.kind === 'resolved' ? resolution.format : batch.format,
    dimensions,
  }
}
