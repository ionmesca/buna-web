# The phone's frame as on the iPhone

2026-12-24.

**Context.** The phone frame had grown its own habits: a title that shrank into a small bar with rows
ghosting behind it, an account door in a row of its own, tabs over Settings, Ask as a sheet beside a
Chat tab that is the same conversation, and a different left edge on almost every screen.

**Decision.**

- **The title stays.** The title and its pill are pinned at full size, and the account door is the pill's
  last cell (native TopBar, TopBarControlPill). The bar is the page's own ground. This replaces the
  compact header of `2026-10-04-p1-screen-frame-in-routes.md` and `2026-10-04-int-compact-header-material.md`.
- **One left edge.** Bars, titles, tabs and rows start at `--chrome-edge-inset` (20 px) on a phone.
- **One fade.** Rows dissolve under the bars through `edge-fade-top` and `edge-fade-bottom` (app.css), a
  smoothstep mask, so light and dark share the curve.
- **The current tab** has a wash that glides to the next one. It is a CSS transition, so a second tap turns
  it round from where it is.
- **Settings is a page over the rooms** (native's full-screen cover). The bar leaves for it, and its home
  ends with Done, which runs `close_settings`: back to the entry Settings was opened from, also after a
  reload, or to Plan when Settings was the first page.
- **Ask on a phone is the Chat room.** `open_ask` goes to `/chat`, and `?ask=1` lands there in place. The
  draft is shared by every Chat surface and Back returns to the page, so the sheet had nothing of its own.

On desktop:

- **The Ask panel slides** at the sheet's pace when pressed. Docked, the page makes room as it comes. A key
  still acts at once (ADR 0014).
- **Messages centre on the content column.** `shell.css` says what stands beside it (`--content-left`,
  `--content-right`) for the toast, the could-not-open line and the reconnecting pill.
- **The sidebar and Settings' rail** share one row (`nav-row.ts`).

**Consequence.** The account door shows the person's photo or initial ([Settings](2026-12-24-settings-as-on-iphone.md)).
The in-page tabs (Upcoming and History, Groceries and Pantry) scroll away under the title, where the iPhone
pins them too.
