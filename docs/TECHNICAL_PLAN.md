# Technical Plan

## Architecture

The application is designed as a static website. All document handling and notation processing must happen inside the visitor's browser while the page is open.

```
User selects image/PDF
        |
        v
Browser file memory (no upload)
        |
        v
PDF/image page renderer
        |
        v
OMR: staff lines, symbols, noteheads, rests, accidentals
        |
        v
Normalized notation model
        |
        v
Jianpu conversion rules (data/jianpu-rules.json)
        |
        v
Overlay layout on original page
        |
        v
Export new PDF/image locally
```

## Planned components

1. **File input:** browser File API and object URLs.
2. **PDF rendering:** evaluate a free/open-source browser PDF renderer. Bundle or pin a known version; avoid sending documents to an online conversion service.
3. **Image processing / OMR:** evaluate browser-compatible open-source image processing and implement/extend recognition locally. OMR accuracy must be tested against varied scans and photographed scores.
4. **Conversion engine:** pure JavaScript module that consumes normalized notation events and the owner-approved JSON rules.
5. **Overlay and export:** draw Jianpu annotations over a rendered page and generate a new PDF/image in the browser using a free/open-source library.

## Runtime and privacy constraints

- No backend or database server.
- No analytics, telemetry, remote AI, or file upload endpoint.
- No service worker, scheduled task, or background processing after the page is closed.
- Do not persist uploaded music files in localStorage, IndexedDB, or remote storage.
- Revoke object URLs and release temporary page resources when a file is cleared or the page is closed.
- Any third-party library must be free/open-source, have a compatible license, and be pinned to a reviewed version.
- External libraries may be downloaded as static assets at page load; user documents must never be sent to their hosts.

## Important technical risks

- OMR is the most difficult part. Reading a clean digital score is easier than reading skewed, low-resolution, handwritten, or photographed sheet music.
- Music notation includes overlapping symbols, beams, ties, tuplets, key signatures, accidentals, voices, and multi-staff instruments. Recognition needs confidence values and a correction/review step.
- Overlay placement depends on accurate page geometry and notehead coordinates.
- PDF export must preserve the original page appearance while adding readable Jianpu annotations.
- Browser memory and processing time depend on page count and image resolution.

## Acceptance criteria

- Works without a paid API, paid hosting, or required credit card.
- No document data leaves the browser.
- Nothing processes after the user closes the page.
- Supports image and PDF input.
- Displays recognition results for review before final export.
- Exports a new file containing the original score and aligned Jianpu annotations.
- Conversion output follows only the owner-approved rules and test examples.


## Implemented: first conversion engine

- `src/jianpu-engine.js` is a dependency-free browser-compatible ES module.
- It accepts normalized pitch events (for example `C4`, `F#4`) and returns Jianpu degrees, accidentals, octave-dot metadata, rhythm metadata, rests, chord groups and beam groups.
- Beam-connected notes are compact, e.g. `11 4`.
- It does not recognize notation from pixels and must not be described as OMR.
- Regression tests are in `tests/jianpu-engine.test.js`; run with `npm test` in a Node.js environment.

## OMR research candidates (not integrated)

- **Partsong / homr-rs** demonstrates an on-device browser PWA architecture using WebAssembly and ONNX Runtime Web. It is a promising technical reference for the no-backend requirement, but its exact source/model licenses, model hosting strategy, browser compatibility (especially iOS Safari), bundle size, and attribution obligations must be audited before adoption. See https://github.com/pzfreo/partsong and https://github.com/liebharc/homr.
- **Audiveris** is a mature local OMR application with MusicXML output and an integrated correction editor, but it is a Java desktop application under AGPL-3.0, not a drop-in browser library. It is useful as a reference or optional offline workflow, not the current static-site solution. See https://github.com/Audiveris/audiveris.
- Do not add a paid OMR API or upload user scores to any third-party service.

The next engineering step is to evaluate a browser-compatible OMR candidate and define a normalized MusicXML/event adapter. The user correction screen must remain part of the workflow because OMR is not perfectly accurate.


## Implemented status (December 2026)

- A dependency-free conversion engine is available at `src/jianpu-engine.js`.
- A browser-native MusicXML parser is available at `src/musicxml-parser.js` for uncompressed `score-partwise` XML.
- The page imports MusicXML locally, groups output by part/staff/voice, and can download converted Jianpu text as a local TXT file.
- A small G-major MusicXML fixture is available at `examples/g-major.musicxml`; expected first-pass melody output is `12 3 7`.
- PNG/JPG/WEBP now have an experimental browser-only OMR Lite prototype in `src/omr-lite.js`: grayscale/Otsu thresholding, five-line staff search, heuristic notehead candidates, and pitch candidates under a treble-clef assumption. The page offers manual pitch/duration correction, staff selection, and local TXT/PNG export.
- The image workflow now includes note-position markers, false-positive deletion, manual note/rest insertion, pitch/duration correction, staff-system selection, basic stem/fill duration guesses, simple beam grouping, and a first PNG overlay/export pass.
- This prototype is not production OMR and does not meet a verified accuracy target yet. PDF remains preview-only.
- PNG score overlay/export is available as an experimental first pass for raster images. PDF page rendering and PDF export are still missing.

## Personal-use cost guardrails

- Do not add paid APIs, paid model endpoints, SaaS conversion services, mandatory subscriptions, or free trials that require payment details.
- Do not enable paid hosting, paid GitHub plans, metered cloud functions, or Actions workflows that could exceed free quotas.
- Keep conversion and parsing in the browser. Do not upload scores or extracted note data.
- Before adding any third-party library or model, verify its license, redistribution terms, offline/browser behavior, size, and whether any usage can incur a charge.
- The current MusicXML parser uses only built-in browser APIs. It does not download models or contact external services at runtime.
- If free hosting would require making a personal repository public, do not change repository visibility without the owner's explicit decision. A local static server is a zero-cost alternative.


## OMR Lite implementation notes

See `docs/OMR_LITE.md`. The prototype deliberately favors a correction-first workflow over silently inventing uncertain notes. Its confidence values are heuristic and must not be interpreted as measured probabilities. Do not claim 80-90% accuracy until tested against a labeled score set.
