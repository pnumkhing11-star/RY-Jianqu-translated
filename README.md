# RY Jianpu Translator 2.0

A private-first web workspace for converting staff notation to Chinese numbered notation (简谱).

## GitHub Pages frontend
The repository root contains index.html. Enable Pages in Settings → Pages → Deploy from a branch → main → /(root). The frontend is static and does not perform OMR by itself.

After Pages is published, enter your self-hosted backend URL in the Backend URL field. Uploaded score files are sent only to that URL.

## Private OMR backend
The backend/ directory contains a FastAPI scaffold intended to run on your own VPS/cloud VM using Docker Compose.

1. Copy .env.example to .env and set a strong API_TOKEN.
2. Set CORS_ORIGINS to the exact GitHub Pages origin, for example https://pnumkhing11-star.github.io.
3. Install a reviewed, pinned Audiveris build at the path configured by AUDIVERIS_COMMAND.
4. Verify its CLI arguments against that exact build.
5. Run docker compose up --build -d and check /api/health.

Do not expose the API publicly until HTTPS, authentication, rate limiting, upload limits, and CORS have been configured.

## Current limitations
- OMR is wired to Audiveris but is not bundled or verified in this repository yet.
- Jianpu conversion is an initial pass. Human review is required.
- Export currently provides JSON. A polished Jianpu PDF/PNG export and in-browser note correction are future work.
- This is a scaffold, not a production-ready service.

## Privacy
The browser sends uploaded files to the backend URL explicitly entered by the user. No third-party AI vision API is used by this code. Choose a backend you control and review its hosting/storage policies.
