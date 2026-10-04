# Need: slot imports pull a whole domain into the first load

- Date: 2026-10-04 (S4, for the Lead)
- Context: `src/app/slots.ts` imports `ShoppingCount` from `@/domains/shopping` (the only import
  the boundary rules allow). In a production build the index's other exports (ShoppingScreen,
  SharedListScreen, the drawers) land in a chunk the entry preloads, so route code splitting does
  not keep Shopping off the first load. Every domain that fills a slot does the same.
- Decision: S4 changed nothing shared. A local trial with `"sideEffects": ["*.css",
  "./src/main.tsx"]` in package.json let the bundler drop the unused re-exports and cut the
  preloaded JavaScript by about a tenth.
- Consequence: The Lead decides between `sideEffects` in package.json (one line, all domains) or a
  slot entry point the boundary rules allow (for example `src/domains/<d>/slots.ts`).
