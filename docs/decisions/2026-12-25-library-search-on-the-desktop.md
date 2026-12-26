# Search at the top of the Library, and ⌘K finds recipes

- Date: 2026-12-25 (owner)
- Context: On a wide window the Library's search stood in a row of its own under a header that was mostly empty,
  and scrolled away with the page. The sidebar's search (⌘K) listed pages and commands only, so typing a recipe's
  name found nothing.
- Decision:
  - On the desktop the search field, the filters and List or Grid share the header, which stays while the page
    scrolls. The filters that apply stay as chips over the recipes. The phone keeps native's row under the title.
  - Once something is typed, ⌘K also lists the recipes and collections that match, by the Library's own search
    (title, cuisine, tag), under the commands. Cooked and Archived count as collections. Archived recipes stay out.
- Consequence: the palette asks for the Library only once something is typed, so opening it costs nothing. It
  shows the first twelve recipes; the Library's own search shows them all.
