# Receipts open their place only on tap

- Date: 2026-10-04 (S8, Chat and Ask)
- Context: The owner ruled that receipts navigate only on tap (no auto-walk). Each receipt needs
  a target that exists on the web.
- Decision: A slot or dish receipt opens `linkFor({slotId, dishId})`, the Plan with that meal in
  view. Shopping and pantry receipts open `/shopping`. A recipe result opens the recipe's Read
  page through `backend/links.ts`. Memory and undo receipts have no target. Highlighting the
  target and showing the receipt strip there is the target package's job (S3, S4), triggered by
  the `?meal=` link.
- Consequence: Chat never navigates by itself. On a phone, the Ask sheet closes when its receipt
  opens a place.
