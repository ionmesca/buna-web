# One press saves a recipe from the public catalog

- Date: 2026-12-26
- Context: A recipe at heybuna.com/catalog could only reach the Library by copying its link into Import,
  which read the page anew, with a model, and lost amounts, timers and step links on the way.
- Decision:
  - **`/save/<recipe>`** is where the catalog's Save button leads. It imports that catalog link into the
    current household; the backend copies the recipe as the catalog has it, with no review, and counts it
    against no import allowance. The few recipes the catalog may not hand out whole have no Save button;
    a link to one, typed by hand, is an ordinary import and counts as one. The recipe takes the entry's place, so Back leads to the catalog.
  - A recipe the Library already has, from the same source or word for word, opens as it is; an archived
    one comes back. Nothing is overwritten.
  - Signed out, sign-in comes first and leads back. Someone new is let through before onboarding, so the
    recipe they came for waits in their Library.
  - What takes longer than ten seconds or fails is Imports' to show. A refusal says why in a toast.
  - Only the catalog's own addresses can be saved this way: the link carries a recipe's name, never a page.
  - On an iPhone with the app, the same address opens the app
    (`public/.well-known/apple-app-site-association`), which saves it the same way.
- Consequence: an install without the assistant has no imports, so there the address leads to the Library.
