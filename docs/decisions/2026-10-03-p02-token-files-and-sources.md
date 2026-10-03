# Token outputs are `tokens.gen.*`; each input carries its own source stamp

- Date: 2026-10-03 (P0.2)
- Context: ADR 0008 names the outputs `tokens.css` / `tokens.ts` and a separate `inputs/SOURCES.json`.
  Biome formats and lints anything not matching `*.gen.*`, which rewrote the generated CSS, and P0.3 also
  adds inputs, so one shared `SOURCES.json` would be a merge hotspot.
- Decision: The generator writes `src/design-system/tokens/tokens.gen.css` and `tokens.gen.ts` (the repo's
  generated-file convention, already excluded from Biome). Each input JSON embeds
  `$source: { repo, commit, files: { path: sha256 } }`. `bun run tokens:refresh` (with
  `BUNA_NATIVE_DIR`, default `~/Developer/buna-native`) re-extracts; `bun scripts/tokens/extract-native.ts --fonts`
  also re-converts the fonts (needs `uvx fonttools`).
- Consequence: Import tokens from `src/design-system/tokens/tokens.gen` (TS) and never edit either file.
  If a single `SOURCES.json` is still wanted, it can be generated from the `$source` stamps.
