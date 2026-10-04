# "Bring a few recipes" and "Let Buna find some" call other packages' actions by name

- Date: 2026-10-04 (S2)
- Context: On an empty instance the first plan has nothing to pick from (PLAN 1.7a branch 3).
  Import intake and review are S5's; asking the agent is S8's. Neither is on `pkg/s2`.
- Decision: The step runs `import_recipe` (`{url}` or `{preExtractedText}`) and shows the jobs
  through Library's `useImports`; a job ready for review opens S5's review. "Let Buna find some"
  shows only when `getAgentPreflight` reports web search, and runs `ask_buna` with
  `{text: "Find and save 3 dinners we'd like, then plan the next 3 days"}` plus the Keep off
  words, then opens Chat. Once the household has a recipe, "Plan my meals" makes the first plan
  from it.
- Consequence: On `pkg/s2` alone these two doors answer "unknown action"; the step shows the
  calm failure line with Retry. They work once S5 and S8 merge. If S8's `ask_buna` input is not
  `{text}`, the Lead adjusts the one call in `ui/BringStep.tsx`.
