# Estimated amounts on an imported recipe

- Date: 2026-11-20 (Read page, Cook)
- Context: An import from a video or caption often names its ingredients without amounts, or with
  word amounts the shopping list and scaling cannot use ("a pound of crispy bacon"). Owner ruling
  (11 and 13 Nov 2026, the ~90% rule): fill them with sensible amounts when the model is confident,
  grounded in the post, and mark them as estimated. Until now the backend replaced the lines only
  when most amounts were missing and said so in one note, so a cook could not tell which amounts
  were Buna's. From 20 Nov the backend estimates every missing amount, takes any amount the post
  states elsewhere (a step's "50 g oyster sauce") as read, and marks each estimated line
  (`recipes.ingredients[].amountEstimated: true`). It also adds the note kind
  `steps_and_amounts_written` for an import where Buna wrote the method and estimated amounts.
- Decision: An estimated amount reads "about 6 tbsp" wherever the recipe shows amounts: the Read
  page's ingredient rows (and their spoken label) and Cook's step chips and rail. It scales and
  follows the units lens like any amount. The note's copy:
  `amounts_estimated` "Buna estimated the amounts the post left out. They're marked “about”." and
  `steps_and_amounts_written` "Buna wrote the steps and estimated the amounts. The post only named
  the ingredients." Native uses the same words.
- Consequence: The mark is the backend's to keep. `recipes:update` keeps it on a line whose text is
  unchanged and drops it on an edited line, whatever a client sends, so an editor need not send it.
  The fixture's Instagram soup now carries `steps_and_amounts_written` and an estimated butter, so
  the dev build and the Read page's browser tests show both.
