# OMR Lite (experimental)

## What is now implemented

- `src/omr-lite.js` is a dependency-free, browser-only image analysis prototype.
- It applies grayscale conversion and Otsu thresholding, searches for five horizontal staff lines, samples notehead-like dark regions at diatonic staff positions, and returns pitch candidates with confidence estimates.
- The image upload page runs this module locally for PNG, JPG and WEBP images.
- Detected pitches and note durations can be edited before conversion; the user chooses the key signature manually.
- The output can be downloaded as a draft Jianpu TXT file.

## Current supported scope

- Printed, high-contrast image scores.
- One selected staff system at a time.
- Treble clef assumption.
- Basic filled notehead candidates on staff lines and spaces.
- User-selected major/minor key signature.
- Manual correction of pitch and duration.

## Known limitations

This is an early heuristic, not a trained production OMR model. It does not reliably identify clefs, key signatures, time signatures, rests, stems, beams, ties, slurs, tuplets, accidentals written inside a measure, chord structure, multiple voices, or bass clef. It assumes the bottom staff line is E4 and defaults all detected notes to one beat. It may miss hollow noteheads and can mistake staff-line intersections or other printed marks for notes. Skewed, handwritten, low-resolution, multi-staff, or crowded scores may fail.

Confidence is a heuristic score, not a calibrated probability. No 80-90% accuracy claim is made until a representative test set has been evaluated. Always review and correct every detected pitch and duration.

## Privacy and cost

All image processing runs in the current browser tab using Canvas and JavaScript. The selected score is not uploaded, stored, or sent to an API. No paid service or external runtime library is used. The page does not continue processing after it is closed.

## Next steps

1. Build a small labeled test set of clear printed scores and compare detections with ground truth.
2. Improve staff-line removal, notehead localization, and duplicate suppression.
3. Add accidental, rest, stem/beam and rhythm recognition.
4. Add PDF page rendering and score overlay/export only after image recognition is dependable.
