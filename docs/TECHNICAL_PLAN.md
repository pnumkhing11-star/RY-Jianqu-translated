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
