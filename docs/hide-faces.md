# Hide Faces — decisions and reasoning

Hide Faces finds faces in still images and blurs them (default) or covers them with a smiley. This
page records what was decided and why, so a later change does not undo a choice without knowing
what it was protecting. Measurements behind these decisions were taken on 2026-12-06 on a private
set of 13 labelled photos (group shots, side faces, sunglasses, masks, a drone shot, a sideways
sleeping face) plus five public Wikimedia Commons photos.

## Detector: libfacedetection (YuNet), compiled to WebAssembly by us

| Option                                  | Download                   | Why not                                        |
| --------------------------------------- | -------------------------- | ---------------------------------------------- |
| **libfacedetection (YuNet), our build** | **~351 KB, ~180 KB gzip**  | chosen                                         |
| YuNet through onnxruntime-web           | 14.8 MB runtime            | same model, ~40x the download                  |
| YuNet through OpenCV.js                 | 13.3 MB                    | same model, ~38x the download                  |
| MediaPipe BlazeFace                     | 14.9 MB runtime + model    | size; built for faces looking at the camera    |
| SCRFD (InsightFace)                     | runtime + ~2.5 MB model    | pretrained weights are non-commercial only     |
| Browser `FaceDetector` API              | none                       | Chrome only; P2 rules out per-browser features |

- YuNet is trained on in-the-wild photos and detects side faces, small faces (~10 px) and faces
  with sunglasses or medical masks. On the private set it found every face the labels required
  except one partial face and the sideways face (see Rotation).
- libfacedetection is plain C++ with the weights compiled in, so it needs no inference runtime.
- Licence: BSD-3-Clause (libfacedetection). Credit it like any other bundled component.

## Build

- `3rd_party_builds/libfacedetection/` holds only our own files: the wrapper, `build.sh` and a
  README. `build.sh` fetches the upstream source at a pinned commit into a gitignored `.source/`,
  and compiles it in the Emscripten Docker image pinned by digest. No upstream source is copied
  into the repository. Two builds gave byte-identical output.
- Compile the library's NEON path translated to WebAssembly SIMD
  (`-msimd128 -mfpu=neon -D_ENABLE_NEON`). It gives identical detections and runs ~2.4x faster than
  the plain build at the same size. WebAssembly SIMD is available at the project's browser floor
  (Safari 16.4).
- The built `.wasm` and its loader are committed in `src/pipeline/codecs/`. A normal `pnpm build`
  bundles them into `dist` like the other codecs. Nobody needs Docker unless they change the
  detector.

## Detection settings

All of these live in `src/pipeline/stages/faces-plan.ts`.

- **Recall over precision.** A missed face is a privacy failure; a false box is one tap to remove in
  Edit. Keep upright detections scoring **50 or more** (out of 100). Real side faces scored 50–69
  in testing, so raising the threshold loses them.
- **No extra false-positive filtering.** False hits are mostly ears, backs of heads, hands and
  patterned surfaces, and the user removes them in Edit.
- **Overlapping boxes keep the higher score, whatever their orientation.** Letting upright boxes
  always win was tried and lost a sideways face: a weak upright box over part of it suppressed the
  rotated box over the whole face.
- **Sizes: long edges 320, 640, 1280, 1920 and 2560**, but never more than a 4× upscale. YuNet
  finds faces of roughly 10–300 px in the image it is given. The 320 pass matters for close-ups:
  without it, a face that overfills the frame gets a box that slides off the eyes.
- **Large passes are tiled** into 1024 px tiles overlapping by 320 px. The detector's memory grows
  with its input and never shrinks: a 2560 × 3200 pass took 530 MB, a 1024 tile takes 68 MB.
  Detection time per pixel is the same either way.
- **Rotation: upright, 90° and 270°.** A face lying sideways scored 42 upright and 81 rotated, so
  rotated passes are needed. Rotated passes also produce confident false hits, so a rotated
  detection needs **80 or more**. **180° is not run:** every 180° detection in testing was false.
  Upside-down photos rely on the EXIF orientation the decoder already applies.
- **Time is not a constraint here; accuracy is.** Measured in Chromium on a desktop: 0.2–14 s per
  image in one worker. Small images are the slowest, because they get upscaled 1920 and 2560
  passes. A 3240 × 2160 photo takes about 8 s. About 90% of it is the detector itself; the model
  stays loaded in each worker, so there is no start-up cost to save. Preview splits a scan across
  its workers (below), which cut a scan from about 10 s to under 4 s (2026-12-07, Apple M1).
- Boxes can extend slightly past the image edge (a face cut off by the frame). They are stored that
  way; only the masking loops are clamped. Fitting the ellipse to a clamped box would leave the
  visible half of a cut-off face uncovered at the edge.

## Masking

All of this lives in `src/pipeline/stages/mask.ts`: plain pixel arithmetic with no canvas, so every
engine writes the same bytes. Canvas blur filters are missing in some workers and differ between
engines where they exist.

- The mask covers the **face, not the head**. The detector's box is enlarged by 10% (width and
  height, about its center) as a margin. Side faces can still show the nose tip and lips past the
  ellipse; in Edit the user removes a box that is too small and draws a bigger one.
- **Mask shape: an ellipse 10% smaller than the enlarged box**, for blur and smiley alike, so it
  covers about the detector's own box. The full box's ellipse covered more of the surroundings than
  needed. The stored box stays enlarged; only the drawn ellipse is smaller (`ELLIPSE_SCALE`).
- **Default: blur, in a circular shape**, strong enough that the face cannot be recognized: three
  box-blur passes with a radius of a fifth of the box's shorter side (a quarter was judged stronger
  than needed). The radius scales with the box, so small faces are not blurred lightly. Color is
  blurred weighted by alpha, so a face beside transparent pixels gets no dark fringe.
- **Smiley:** our own drawing (a yellow face, dark outline, two eyes, a smile), not an emoji font
  (Apple's emoji cannot be redistributed; others need attribution). It is opaque, so nothing of the
  face shows through, and it stretches to the ellipse.
- Masking runs on the decoded, orientation-corrected image, before crop and rotate, so the boxes stay
  in source coordinates whatever the user edits.
- **Masking counts as an edit.** `requestIsSatisfiedBySource` (`src/domain/job.ts`) treats an image
  with a face to mask, or one not yet scanned, as not satisfied by its source, so pass-through and
  the "keep the original if it is not smaller" rule (P5) can never return the unmasked file. Only a
  scan that found nothing leaves the original eligible. See also `docs/future_notes.md` on embedded
  metadata previews.

## Where the boxes live, and how each mode gets them

- The boxes are stored on the image's own record in the batch store (`ImageRecord.faces`),
  normalized to the decoded image. Absent means not scanned yet; an empty array means scanned with
  no face found. Removing the image or clearing the batch removes them, so there is no cache to
  clean up. They are deliberately not part of `edit`: a non-null `edit` changes crop sizing, the
  dimension rule and pass-through.
- **Preview scans in a separate `detect-faces` job**, which the worker pool never supersedes nor
  lets supersede anything (`src/pipeline/pool.ts`). The pool drops the result of any older job for
  the same image when a newer one arrives; if the scan rode inside the Preview encode, changing the
  quality during a 14 s scan would throw the boxes away and start again.
  `src/ui/faces/faces-service.ts` (`ensureFaces`) returns the stored boxes or runs one scan and
  stores its result, so an image is scanned once however many encodes follow. Its only state is
  the scans in flight, each removed when it settles.
- **A Preview scan is split by orientation across the pool's workers** (one job each for 0°, 90°
  and 270° on a three-worker pool), because Preview waits for the scan and its other workers would
  sit idle. Each job returns its detections unmerged (`detectCandidates`), and `ensureFaces` merges
  them in orientation order, which is the order a single worker would produce them in, so the boxes
  are identical. A one-worker pool (mobile) gets a single job, without the extra decodes.
- **Preview drops scans of images it has left** while they still wait for a worker
  (`dropQueuedScans`, `pool.dropIfQueued`). Otherwise stepping through eight images would queue
  eight scans, and the image on screen would wait behind all of them. A job already running
  finishes; a scan with any of its jobs dropped stores nothing, and the image is scanned again if
  it is shown again.
- **The run does not scan separately.** Every image's job starts at once, so separate scans would
  all queue ahead of every encode and nothing would finish until the whole batch was scanned. The
  run sends the boxes Preview already stored, if any; otherwise the encode detects them itself and
  returns them on its output (`OutputJobResult.faces`), and the run stores them.
- **Every encode works without boxes:** it detects in the worker itself. A missing or dropped scan
  therefore costs time, never an unmasked face. Preview reads the face count from the encode's
  result, so "No faces found." appears even when its scan did not complete.
- **A failed detector download is retried** on next use rather than cached for the worker's life.

## Scope and interface

- **Still images only.** The option's own label says so: "Hide faces (animated images not
  supported)", on one line, so the qualifier is not mistaken for part of the Blur/Smiley choice
  below it. Masking an animation needs the same face
  covered consistently in every frame, which this approach does not guarantee (P2). The rule is
  keyed on the source: an animated image saved as its first frame is also left unmasked, so the
  note can state one simple rule.
- The option lives inside the **Options** panel, under an **Additional options** control at the
  bottom. It looks like a link but has a full touch-sized target, and it expands in place like a
  tree. It starts expanded, including each time the mobile Options drawer opens, so **Hide Faces**
  is visible without an extra click; the user can collapse it. Hide Faces itself starts off.
  It opens no dialog and takes no space from the main stage. Inside it: **Hide Faces**, with
  **Blur face** (default) or **Draw smiley**.
- The detector is loaded **when the option is turned on**, not when processing starts, so it is ready
  by then: the panel asks both worker pools, Preview's and the run's, to load it
  (`warmFaceDetector`), even while Preview's pool is paused between visits. The service worker
  caches the `.wasm` only once it has been used, never ahead of time.
- **Telling the user.** Preview shows "Finding faces…" instead of "Creating preview…" while it scans.
  When Hide Faces is on and an image has no face, Preview says "No faces found." and the run report
  carries the "No faces found" caveat for that file (Functional Design R-X46). The report's settings
  list "Hide faces" only when the option was on.

## Fixing the boxes in Edit

- While Hide Faces applies to the image, Edit shows a row ("Faces to hide: N", **Add face**) and
  draws each box over the image as the **ellipse the mask will cover**, turned with the image, so
  what the user sees is what gets hidden. Code: `src/ui/edit/EditFacesRow.vue`,
  `EditFaceLayer.vue`.
- **Remove and add only, no move or resize** (the user's decision). Each ellipse has a ×. **Add
  face** turns on draw mode, in which a drag over the image draws a face instead of moving the
  crop; it stays on for several faces until **Done** or Escape. A box that is too small is
  removed and drawn again.
- A drawn ellipse is stored as the box whose mask is exactly that ellipse (`boxForMaskBounds`,
  the inverse of the `ELLIPSE_SCALE` shrink), in source fractions (`unrotateNormalisedRect`), so
  it does not depend on the crop or rotation.
- The ellipses ignore the pointer: the crop rectangle under them still drags. Only the × buttons,
  and the draw surface while drawing, take input.
- Changes are part of the Edit session: **Apply** stores them, **Cancel** drops them, and
  **Remove edit** (crop and rotation) leaves them alone. Apply writes the boxes directly rather
  than through `storeFaces`, whose never-overwrite rule exists for scans.
- Applied changes set `ImageRecord.facesEdited`. With every box removed, the image then has
  nothing to hide, and neither Preview's "No faces found." nor the report's caveat appears: the
  user removed the faces, nothing failed to find them.
- If Edit opens before Preview's scan has finished, Edit waits for it (or runs one) in Preview's
  pool, with **Add face** disabled meanwhile.
- **Known gap:** drawing needs a pointer. Keyboard users can remove a box (each × is a button) but
  cannot add one.

## Testing

- `src/pipeline/stages/faces-plan.spec.ts` (Vitest): the pass plan, the rotation mapping, tiling and
  merge rules, and the detector's input (rotate and resize output) pinned byte for byte, since a
  rounding change there changes which faces are found.
- `tests/e2e/faces.spec.ts` (all three engines): committed public-domain photos of adults in
  `tests/fixtures/faces/`, listed in `SOURCES.md`. `expected.json` holds the faces that must be
  found, by box, and how many false hits are tolerated. It covers a frontal group, the same group
  turned sideways, a profile, small faces in a crowd, a close-up that overfills the frame (which
  guards the 320 pass), and a photo with no faces. Another test checks that the detector is
  fetched only when first used.
- `tests/e2e/faces-private.spec.ts`: a private labelled set, which contains children and is never
  committed. It runs only when `FACE_TEST_DIR` is set, and reads that folder's `expected.json`
  (a minimum face count per image, plus boxes that must be found). Count checks alone missed a
  regression, so a face that once regressed is pinned there by box.
- `src/pipeline/stages/mask.spec.ts`: the 10% enlargement, blur strength at small and large sizes,
  untouched pixels outside the ellipse, the mask's ellipse 10% inside the box, no dark fringe beside
  transparency, cut-off faces, and the smiley's colors.
- `src/domain/job.spec.ts`: masking blocks pass-through; animated sources are never masked.
- `src/domain/edit.spec.ts` and `src/pipeline/stages/mask.spec.ts`: turning a box with the image
  and back; the drawn ellipse and the stored box convert both ways.
- `src/stores/edit-draft.spec.ts`, `src/ui/edit/EditFaceLayer.spec.ts`, `EditFacesRow.spec.ts`:
  Apply stores changed boxes and marks them edited, Cancel drops them; ellipses placed upright and
  turned; × removes the right box; a drawn face masks exactly what was drawn, kept on the image;
  the row's scan when Preview had not finished.
- `src/ui/faces/faces-service.spec.ts`: one scan per image, stored and reused; a failed scan retries;
  a scan split across workers is merged in orientation order and stores nothing if any part fails;
  scans of images Preview has left are dropped; returned boxes never overwrite stored ones.
- `src/app/shell/SidePanelAdditional.spec.ts`: the disclosure, the default, the detector preload in
  both pools.
- `tests/e2e/pool.spec.ts`: a scan neither supersedes nor is superseded by an encode; a queued job
  can be dropped, a running one cannot.
- `tests/e2e/journeys/hide-faces.spec.ts` (all three engines): the detector loads when the option is
  turned on; Preview says "Finding faces…"; the saved file is blurred inside a face and unchanged
  far from it; "No faces found." in Preview and in the run report. Its no-face image is generated,
  because the street photo in the fixtures can draw a false hit. In Edit: a removed face is saved
  as it was, a drawn one is covered, and with every face removed nothing reports "no faces found".
