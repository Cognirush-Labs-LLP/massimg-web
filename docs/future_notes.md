# Future notes

Things to remember when a related piece of work is taken up. Not requirements and not queued
tasks — each entry is a consideration to settle at that time.

## Hide Faces and embedded previews in metadata

Applies when Hide Faces (blur or smiley mask) exists **and** any path keeps source metadata.

Image files can carry a second, smaller copy of the picture inside their metadata:

- the EXIF thumbnail (IFD1), typically 160×120 JPEG;
- larger preview JPEGs some cameras store in the MakerNote;
- XMP and Photoshop IRB thumbnails;
- HEIF/AVIF thumbnail items linked to the primary image.

Masking only the main pixels leaves the face visible in any of these. Today metadata is stripped by
default (R-I17), so nothing leaks. It becomes a leak as soon as metadata is kept, including the
pass-through path that returns the source file unchanged (BL-001).

To decide when taken up:

- Masking must count as an edit, so pass-through and the keep-the-original-if-smaller rule (P5)
  can never return the unmasked source. Done: `requestIsSatisfiedBySource` refuses the source for
  an image with a face to mask, so a masked result is always re-encoded and its metadata stripped.
  An image where no face was found can still be passed through with its metadata.
- Whether to regenerate the embedded thumbnail from the masked output or drop every embedded
  preview. Regenerating keeps file-browser previews working, but has to find every preview location
  across formats. Dropping is simpler and certain, but must be stated to the user (P1). Look for a
  better option first.
