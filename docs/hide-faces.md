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
  image. Small images are the slowest, because they get upscaled 1920 and 2560 passes. A
  3240 × 2160 photo takes about 8 s.
- Boxes can extend slightly past the image edge (a face cut off by the frame). Masking must clamp
  them.

## Masking

- The mask covers the **face, not the head**. The detector's box is enlarged by 10% (width and
  height, about its centre) as a margin.
- **Default: blur, in a circular shape** (an ellipse fitted to the enlarged box), strong enough that
  the face cannot be recognised. Blur strength scales with the box size, so small faces are not
  blurred lightly.
- **Smiley:** our own vector drawing, not an emoji font (Apple's emoji cannot be redistributed;
  others need attribution).
- **Masking counts as an edit.** Pass-through and the "keep the original if it is not smaller" rule
  (P5) must never return the unmasked source. See also `docs/future_notes.md` on embedded metadata
  previews.

## Scope and interface

- **Still images only.** A note next to the option says so. Masking an animation needs the same face
  covered consistently in every frame, which this approach does not guarantee (P2).
- The option lives inside the **Options** panel, under an **Additional options** control at the
  bottom. It looks like a link but has a full touch-sized target, and it expands in place like a
  tree. It opens no dialog and takes no space from the main stage. Inside it: **Hide Faces**, with
  **Blur face** (default) or **Draw smiley**.
- The detector is loaded **when the option is turned on**, not when processing starts, so it is ready
  by then.
- **Edit mode** shows the detected boxes and lets the user delete a box or add one the detector
  missed.

## Testing

- `src/pipeline/stages/faces-plan.spec.ts` (Vitest): the pass plan, the rotation mapping, tiling and
  merge rules.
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
