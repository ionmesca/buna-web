# Sheets keep your place and what you typed

2026-12-25.

**Context.** A sheet that lives in the address (`?meal=`, `?sheet=`, `?review=`) is a navigation, and every
navigation put the phone's page back at its top, so closing a sheet lost the cook's place. On desktop the
opposite held: a new room could open half way down, because its scroller is the main column and not the window.
Turning a phone past 700 px drew the whole app again, and unsaved edits went with it.

**Decision.**

- **Same page, same place.** The router keeps the scroll when only the address of the page on screen changes
  (`src/shell/scroll-place.ts`, in one place for every navigation). A search word that chooses another
  list (a tab, a search, a filter) starts at the top, and so does every new page. Back restores, as before.
- **One frame in two shapes.** `AppShell` and `ScreenFrame` swap the bars around the page, never the page.
  A sheet still changes shape at 700 px, and what is drawn inside it is drawn again: state that must
  outlast that lives above the sheet (`ImportSheet`) or is handed to it (`KeptDraft` in `review-draft.ts`).
- **A late answer closes only its own sheet.** `useOwnClose` (`presence.tsx`).
- **Results stay until the next ones are in**, so a finger on its way to a row meets that row.
- **A recipe told as text asks before it goes**, by swipe, Escape, Back or a link, with the review's question.

**Consequence.** Turning the phone keeps the page, not how far it was scrolled: the two frames scroll
different elements and lay the page out at different heights. A new search word that changes the list has to join `LISTS`.
