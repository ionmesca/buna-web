# Chat's e2e and shots run on the fake build until sign-in lands

- Date: 2026-10-04 (S8, Chat and Ask)
- Context: Signed-in specs on the seeded lane wait for S1's /sign-in. The local fake model never
  writes a link, and it answers at once, so streaming and the gates can't be shot there.
- Decision: `e2e/chat.spec.ts` is written for the seeded lane and also runs on a
  `VITE_FAKE_BACKEND=1 VITE_E2E=1` build served by `vite preview` (config outside the repo, as P1
  did) with `E2E_FAKE_BUILD=1`. The recipe-link test runs only there, on the demo model. Every
  turn carries a unique suffix. `e2e/shots/chat.shots.ts` covers the room, a turn undone,
  History, a past sitting, Ask over Plan and the empty room after New chat (last, since the cut
  outlives a reload). Streaming, the gates and the nudges are component shots from
  `chat.browser.test.tsx` with `VITE_S8_SHOTS=<dir>`.
- Consequence: On the seeded lane the link test skips with its reason. A link from the local fake
  model (B1) would let it run there too.
