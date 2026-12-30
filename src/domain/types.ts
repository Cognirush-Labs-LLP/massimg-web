declare const imageIdBrand: unique symbol

/** Stable identity for an image while it belongs to the batch. */
export type ImageId = string & { readonly [imageIdBrand]: true }

export type Format =
  | 'jpeg'
  | 'png'
  | 'webp'
  | 'avif'
  | 'gif'
  | 'bmp'
  | 'tiff'
  | 'jxl'
  | 'jp2'
  | 'heic'
  | 'heif'
  | 'raw'

export type EncodableFormat = Extract<Format, 'jpeg' | 'png' | 'webp' | 'avif' | 'gif'>

export interface NormalisedRect {
  x: number
  y: number
  width: number
  height: number
}

export interface Rgba {
  r: number
  g: number
  b: number
  a: number
}

export type EditOp =
  | { kind: 'rotate'; quarterTurns: 0 | 1 | 2 | 3 }
  | { kind: 'crop'; rect: NormalisedRect; zoom: number; background: Rgba }
  /** A verified, uniform post-crop downscale suggested after a size target was unreachable. */
  | { kind: 'resize'; width: number; height: number }

export interface EditRecord {
  /** Operations are applied in array order. */
  ops: EditOp[]
  /** Incremented whenever the edit changes so stale previews can be discarded. */
  version: number
}

export type FailureReason =
  | { kind: 'decode-failed' }
  | { kind: 'encode-failed' }
  | { kind: 'out-of-memory' }
  /** This one image is over the device's codec budget. Unlike `out-of-memory`, the run goes on. */
  | { kind: 'too-large' }

export interface SizeTargetSkipReason {
  kind: 'size-target-unreachable'
  targetBytes: number
  achievedBytes: number
  format: EncodableFormat
  width: number
  height: number
}

export interface ImageRecord {
  id: ImageId
  name: string
  relativePath: string | null
  sizeBytes: number
  width: number
  height: number
  sourceFormat: Format
  isAnimated: boolean
  frameCount: number | null
  hasTransparency: boolean | null
  edit: EditRecord | null
  /**
   * Hide Faces' mask boxes, normalized to the decoded, orientation-corrected image and already
   * enlarged. Not clamped: a face cut off by the frame has a box that runs past the edge, and its
   * ellipse must be fitted to the whole box (`pipeline/stages/mask.ts`). Absent until the image has
   * been scanned; an empty array means scanned and no face found. Kept outside `edit`, because a
   * non-null `edit` changes sizing and pass-through.
   */
  faces?: NormalisedRect[]
  /**
   * The user changed `faces` in Edit. An empty list then means "nothing to hide", not "no face
   * found", so no notice says otherwise.
   */
  facesEdited?: true
  /** Store mutations keep `failure` and `skipReason` mutually exclusive for this status. */
  status: 'ready' | 'failed' | 'skipped'
  failure: FailureReason | null
  skipReason: SizeTargetSkipReason | null
}

export type ResolvedQuality =
  { kind: 'quality'; value: number; lossless: boolean } | { kind: 'size'; targetBytes: number }

export type BatchDimension =
  | { kind: 'original' }
  | { kind: 'fit-long-edge'; pixels: number }
  | { kind: 'fixed-width'; pixels: number }
  | { kind: 'fixed-height'; pixels: number }

export type ResolvedDimension =
  | BatchDimension
  /** Internal post-edit size. It is never a side-panel setting. */
  | { kind: 'exact'; width: number; height: number }

export type AlphaHandling = { kind: 'preserve' } | { kind: 'flatten'; background: Rgba }

export interface ResolvedSettings {
  quality: ResolvedQuality
  dimension: ResolvedDimension
  format: EncodableFormat
  /**
   * The source's own format, carried through because two pipeline decisions depend on it rather
   * than on the output format: which codec modules a job needs (an animated PNG *source* needs
   * UPNG whatever it is written as — see `pipeline/codecs/routing.ts`), and which decoder
   * `stages/animation.ts` uses.
   */
  sourceFormat: Format
  isAnimated: boolean
  alpha: AlphaHandling
  /** Hide Faces. Absent when the option is off or the source is animated. */
  faceMask?: FaceMaskStyle
}

export type FaceMaskStyle = 'blur' | 'smiley'

export interface Job {
  /** Omitted by existing callers; omission is the ordinary encode operation. */
  kind?: 'encode'
  imageId: ImageId
  /** Raw source bytes are transferable to a worker without adding browser APIs to the domain layer. */
  source: Uint8Array
  edit: EditRecord | null
  settings: ResolvedSettings
  intent: 'preview' | 'run'
  /**
   * Caveats already decided before the job was built — `resolveFormat`'s `animation-substituted`
   * and `animation-flattened`. Optional because most jobs have none and most tests build one directly rather
   * than through `resolveSettings`; `executeJob` merges whatever is here ahead of what its own
   * stages produce, so this is the one place a resolution-time caveat can still reach the report.
   */
  caveats?: Caveat[]
  /**
   * The image's stored mask boxes. Absent while `faceMask` is set, the worker detects them itself
   * and returns them on the output (`OutputJobResult.faces`), which is how a run gets its boxes.
   */
  faces?: NormalisedRect[]
  /** `ImageRecord.facesEdited`: an empty `faces` is the user's choice, so no caveat reports it. */
  facesEdited?: true
}

export interface JpegRecoveryJob {
  kind: 'jpeg-recovery'
  imageId: ImageId
  source: Uint8Array
  edit: EditRecord | null
  faces?: NormalisedRect[]
  /** Already resolved as JPEG, including its alpha-fill decision. */
  settings: ResolvedSettings
}

export interface DimensionRecoveryJob {
  kind: 'dimension-recovery'
  imageId: ImageId
  source: Uint8Array
  edit: EditRecord | null
  faces?: NormalisedRect[]
  settings: ResolvedSettings
  targetBytes: number
  /** The ordinary size search's initial miss, used to seed the first smaller-dimension estimate. */
  achievedBytes: number
  width: number
  height: number
}

/**
 * Finds Hide Faces' candidate faces in some of the detector's orientations, so one image's scan can
 * be split across workers. Never superseded by a later job for the same image.
 */
export interface DetectFacesJob {
  kind: 'detect-faces'
  imageId: ImageId
  source: Uint8Array
  rotations: readonly (0 | 90 | 270)[]
}

/** Turns a source the browser cannot draw (RAW, TIFF) into one it can, for Edit and the Original tab. */
export interface DrawableJob {
  kind: 'drawable'
  imageId: ImageId
  source: Uint8Array
}

export type PipelineJob =
  Job | JpegRecoveryJob | DimensionRecoveryJob | DetectFacesJob | DrawableJob

export type OriginalKeptReason = 'already-within-size-target' | 'encoded-not-smaller'

export type Caveat =
  | { kind: 'transparency-flattened'; fill: Rgba }
  | { kind: 'animation-substituted' }
  | { kind: 'animation-flattened' }
  | { kind: 'metadata-removed'; gpsDataRemoved: boolean }
  | { kind: 'original-kept'; reason: OriginalKeptReason }
  | { kind: 'output-larger-than-input'; inputBytes: number; outputBytes: number }
  | { kind: 'png-quantized' }
  | { kind: 'colour-converted' }
  | { kind: 'auxiliary-images-dropped' }
  | { kind: 'no-faces-found' }
