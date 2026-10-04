# Chat's e2e and shots: the seeded lane, and the demo build for what it can't show

- Date: 2026-10-04 (S8, Chat and Ask; updated once S1's sign-in landed)
- Context: The seeded lane signs in as the owner and runs the local fake model, which never writes
  a link and answers at once; its household starts with S1's onboarding pair and no past sitting.
  The demo build (`VITE_FAKE_BACKEND=1`) has the fictional household's two sittings, every card
  kind and a model that writes links.
- Decision: `e2e/chat.spec.ts` runs signed in on the seeded lane, desktop and phone, and also on
  a `VITE_FAKE_BACKEND=1 VITE_E2E=1` build served by `vite preview` with `E2E_FAKE_BUILD=1`
  (config outside the repo). The recipe-link test runs only on the demo build. Every turn carries
  a unique suffix. Voice runs on S9's fake pair in both. `e2e/shots/chat.shots.ts` shoots the
  room, a turn undone, Ask over Plan, the "+" field, a call's pill, History, a past sitting and the
  empty room after New chat (last, since the cut outlives a reload); on the seeded lane History's
  shot files today's sitting first, since there is no past one. Streaming, the gates and the
  nudges are component shots from `chat.browser.test.tsx` with `VITE_S8_SHOTS=<dir>`.
- Consequence: On the seeded lane the link test skips with its reason; a link from the local fake
  model (B1) would let it run there too. Review shots come from both lanes: the seeded lane for
  the real backend, the demo build for the full card set.
