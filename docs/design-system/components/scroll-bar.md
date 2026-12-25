# ScrollBar

**Purpose.** The desktop's own scroll bar, slim and in Buna's colours, over the page instead of beside it. With a mouse
connected a Mac draws the heavy kind in a white gutter, which cut every header and band short of the edge.

**Props/data.** `along` (`row`: at the scroller's side; `column`: under it), `className` for where its lane starts, e.g.
under a pinned header. It serves the element right before it.

**States.** Gone at rest. Shown while the scroller moves or the mouse is within 40 px of its end edge, for 0.9 s after.
Wider and darker under the mouse and while dragged. A page that fits has none.

**Motion.** Opacity over `--dur-color`. The thumb follows the scroll with no easing.

**Actions.** Drag the thumb.

**Accessibility.** Hidden from screen readers; the scroller keeps its keys, wheel and focus. A touch screen and forced
colours keep the system's bar.

**Path.** `src/design-system/components/ScrollBar.tsx`, `src/design-system/scroll-bar.ts`, `.scroll-bar` in
`styles/app.css`. Stories: `Components/ScrollBar`.

**Web-transfer notes.** Only for what runs to a pane's edge: the page, the sidebar, the Ask thread, a recipe beside a list
and its ingredients. A menu, a sheet or a code block needs nothing: the system's bar is slim and warm there by itself.
