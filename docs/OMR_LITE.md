# OMR Lite (experimental)

## What is now implemented

- `src/omr-lite.js` is a dependency-free, browser-only image analysis prototype.
- It applies grayscale conversion and Otsu thresholding, searches for five horizontal staff lines, scores both filled-note centers and hollow-note outlines, checks for vertical stems, and looks for simple beams connecting adjacent same-direction stems.
- Detected note positions are marked on the source image. False detections can be removed, and missed notes or rests can be added manually.
- The image upload page runs this module locally for PNG, JPG and WEBP images.
- Detected pitches and note durations can be edited before conversion; the user chooses the key signature manually.
- The output can be downloaded as a draft Jianpu TXT file.
- For detected image notes, the page can draw Jianpu numerals above the selected staff and export a PNG locally.

## Current supported scope

- Printed, high-contrast image scores.
- One selected staff system at a time, with a selector when multiple candidate systems are found.
- Treble clef assumption.
- Basic filled and hollow notehead candidates on staff lines and spaces.
- Preliminary whole/half/quarter duration guesses from notehead fill and stem presence.
- Basic single-beam grouping for adjacent notes when a continuous beam is detected.
- Staff-system selector when multiple five-line groups are found.
- User-selected major/minor key signature.
- Manual correction of pitch and duration, plus manual insertion of notes and rests.

## Known limitations

This is an early heuristic, not a trained production OMR model. It does not reliably identify clefs, key signatures, time signatures, rests, flags, multiple beam levels, ties, slurs, tuplets, accidentals written inside a measure, chord structure, multiple voices, or bass clef. Stem and beam detection is heuristic and can confuse staff lines or nearby marks. It assumes the bottom staff line is E4. Duration estimates are provisional: filled head with stem is treated as a quarter note, hollow head with stem as a half note, hollow head without stem as a whole note, and a detected single beam as an eighth-note group. It can still miss noteheads and mistake staff-line intersections, stems, clefs, or other printed marks for notes. Manual-added notes are appended to the detected sequence; they are not yet inserted at a selected position. Skewed, handwritten, low-resolution, multi-staff, or crowded scores may fail.

Confidence is a heuristic score, not a calibrated probability. No 80-90% accuracy claim is made until a representative test set has been evaluated. Always review and correct every detected pitch and duration.

## Privacy and cost

All image processing runs in the current browser tab using Canvas and JavaScript. The selected score is not uploaded, stored, or sent to an API. No paid service or external runtime library is used. The page does not continue processing after it is closed.

## Next steps

1. Build a small labeled test set of clear printed scores and compare detections with ground truth.
2. Improve staff-line removal, notehead localization, and duplicate suppression.
3. Add accidental, rest, stem/beam and rhythm recognition.
4. Add PDF page rendering and PDF export after image recognition and the PNG overlay have been tested on real scores.
