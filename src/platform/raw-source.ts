import { mayBeRaw } from '@/domain/classify'

/** `mayBeRaw` for a stored file, reading only its first bytes. */
export async function fileMayBeRaw(file: Blob): Promise<boolean> {
  return mayBeRaw(new Uint8Array(await file.slice(0, 64).arrayBuffer()))
}
