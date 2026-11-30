# Contributing to CiteDiff

Thank you for contributing to **CiteDiff** (`SynthesisxLabs/CiteDiff`).

## Workflow
1. Fork or branch cleanly from `main` (`feat/<topic>`, `fix/<topic>`, `docs/<topic>`).
2. Read [AGENTS.md](AGENTS.md) and [ARCHITECTURE.md](ARCHITECTURE.md) before editing Scrapingdog parsers or caching logic.
3. Keep pull requests focused, small, and tested (`npx tsc --noEmit && npx vitest run && npm run build`).
4. Never commit `.env.local`, API keys, or raw SQLite databases (`data/*.sqlite`).
5. Include unit tests in `tests/` for any parser or GEO scoring changes.
