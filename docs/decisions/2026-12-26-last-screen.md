# The last screen is drawn before the app has loaded

- Date: 2026-12-26 (Speed)
- Context: with remembered screens (2026-11-29) and a presumed session (2026-12-25), what a repeat open
  still waited for was the app itself: downloading, parsing and running it, about 0.45 to 0.7 s on the
  phone profile (4x slower CPU, 40 ms network). The iPhone app shows a snapshot of itself meanwhile;
  the web showed an empty page.
- Decision: Plan, Library and Shopping are pictured (`src/shell/last-screen.ts`): a copy of the frame's
  HTML as the top of the page shows it, without what is hidden, open over the page or below the fold.
  The next open draws that picture over the empty page from `public/last-screen.js`, before the app's
  code runs, and the app removes it in the frame in which it has drawn the same room itself.
- Decision: a file of its own, not a script in `index.html`: the site's policy (`vercel.json`) allows no
  inline script. It is fetched beside `config.js`, which the page waits for anyway.
- When a room is pictured: once nothing in it has changed for 1.5 s and the page is idle, and as the
  page is hidden. A room that changed and was left before that loses its picture, so an open never
  starts from what the person had already changed.
- When it is shown: at the room's plain address, in the same build, on the same day, at the same width,
  and not where the page was left scrolled (a reload goes back there). Anything else opens as before.
- Privacy: a picture is one more remembered answer (`backend/memory.ts`), kept only for a signed-in
  account and wiped with the rest at sign-out or when another account signs in. It holds what the screen
  shows: never a share link, which the page keeps in code, not in its HTML.
- The picture is inert and hidden from assistive tech. A tap made on it is made again when the app takes
  over, if the same button or link is there. It stays at most 1.5 s after the app has drawn its page,
  and 8 s in all.
- Consequence: a repeat open shows the person's screen in about 0.15 to 0.25 s on the phone profile. For
  a few tenths of a second it can be looked at but not scrolled.
- Consequence: what a room draws at first must not depend on a read that is not remembered, or it moves
  as the app takes over. Pictures that act a scene once (`StillLife`) stand still when the picture
  already showed them.
- Tests: `src/shell/last-screen.browser.test.tsx`, `src/backend/memory.test.ts`.
