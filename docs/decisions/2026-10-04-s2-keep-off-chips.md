# Keep off shows three quick picks, then More

- Date: 2026-10-04 (S2)
- Context: PLAN 3.4 says "8 EU chips + More + Something else", from the v5.1 brief. The prototype's
  latest build (`onboarding-v51/src/app.js`, `KO_TOP` / `KO_MORE`) shows three quick picks
  (Peanuts, Tree nuts, Milk) and keeps the other eleven EU names behind More, after the owner's
  "onboarding shows value, not questions" rule.
- Decision: The web follows the prototype's latest build: three quick picks, More opens the
  eleven others in place, a pick made under More is promoted into the visible set, and Something
  else saves a typed word (synonyms widen to EU names, never narrow). The honest line is the
  prototype's "Buna plans around these. Check labels when you shop."
- Consequence: Every EU name is still one tap away; nothing picked is ever hidden by collapsing
  More. If the owner wants the eight-chip layout back, it is `QUICK_PICKS` in
  `src/domains/onboarding/allergens.ts`.
