import type { ImageRecord } from '@/domain/types'
import { getSourceFile } from '@/platform/source-files'
import { getPreviewPool } from './preview-pool'

/**
 * The source as an `<img>` can show it: the file itself, or for RAW and TIFF, a copy made from the
 * same pixels the encoder will get. Rejects when no copy can be made.
 */
export async function getDrawableSource(
  image: Pick<ImageRecord, 'id' | 'sourceFormat'>,
): Promise<Blob | undefined> {
  const file = await getSourceFile(image.id)
  if (file === undefined || (image.sourceFormat !== 'raw' && image.sourceFormat !== 'tiff')) {
    return file
  }

  const source = new Uint8Array(await file.arrayBuffer())
  const pool = getPreviewPool()
  // Leaving Preview cancels the pool, and Edit opens right after that.
  pool.resume()
  const outcome = await pool.run({ kind: 'drawable', imageId: image.id, source }).done
  if (outcome.outcome === 'completed' && outcome.result.kind === 'drawable') {
    return outcome.result.blob
  }
  throw new Error('no drawable copy of the source')
}
