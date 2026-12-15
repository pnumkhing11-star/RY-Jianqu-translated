# Browser-only MusicXML import

The site now supports importing uncompressed MusicXML files (`.musicxml` or `.xml`) and converting their note events locally in the browser.

## Try the sample
Use the **ลองไฟล์ตัวอย่าง** button in the website, or open `examples/g-major.musicxml`. Expected first-pass output:
- Opening key: G major
- G4 and A4 are beamed eighth notes, so they display as `12`
- B4 and F#4 are separate quarter notes
- Expected Jianpu sequence: `12 3 7`

## Supported in this first parser
- MusicXML `score-partwise` documents
- Key signature fifths and major/minor opening key
- Pitch, octave, duration/divisions, voice and staff
- Measure-level accidental reset and basic accidental carry
- Beam begin/continue/end grouping
- Chord grouping through MusicXML `<chord/>`
- Rests, ties, slurs and tuplets retained as event metadata
- Key signature changes update written pitch while Jianpu degree mapping stays anchored to the opening key\n- Standalone short notes show underlines; octave register is shown with combining dot marks in the text preview\n- Converted results can be downloaded as a local `.txt` file

## Not yet supported
- Compressed `.mxl` archives
- MusicXML `score-timewise`
- Full transposing-instrument handling, percussion, tablature, figured bass
- Double accidentals are simplified and flagged
- Grace notes use a visible warning and provisional 0.5-beat placeholder
- Complex cross-staff/multiple-voice alignment is not laid out as a score
- This is a MusicXML parser, not OMR. Images and PDFs are still preview-only.

## Privacy and cost
No external runtime dependency, paid API, backend, upload, analytics, or cloud conversion is used by this feature. The sample file is fetched only from the same static website origin when the user taps the demo button; user-selected MusicXML files are read from the local File object. Parsing and conversion use browser-native APIs. The source repository is hosted on GitHub; GitHub Pages has a free static-site tier, but repository visibility and Pages settings are controlled by the account owner.
