# EditorCard, LineRows, TitleAndServes, ServingsStepper, StepNumber

**Purpose.** The cards an editor is made of (native RecipeEditView and ImportReviewView): the recipe editor and
the import review share them, so a recipe is edited the same way before and after it is saved.

**Props/data.**
- `EditorSection`: `label`, `problem?` (what stops a save, on the label's line), rows as children. With it `AddRow`,
  `RemoveRow`, `FIELD_ROW` and `FIELD_TEXT` (a bare field that lets its row draw the focus line), `LEAD`, `ROWS` and
  `useRowFocus`.
- `LineRows`: rows of `{ key, text }`, a `noun` that names them ("Step 2", "Add step"), the `mark` that leads each,
  `blank()` for a new one, `doubt?`.
- `TitleAndServes`: the first card. `servings` is the text as typed.
- `ServingsStepper`: minus and plus round a count or a field.

**States.** A line in doubt stands on `muted` behind a 3 px `warning-ink` rule. A field with a problem draws its row in
the error line. An empty section is its Add row alone.

**Actions.** Return opens the next line, Backspace in an empty one folds it away. After a removal the keyboard is on
the row that took its place.

**Accessibility.** Every field and remove button carries its row's name. A line in doubt says why as its description.

**Path.** `src/design-system/components/`, one file each. Stories: `Components/EditorCard`, `Components/LineRows`,
`Components/TitleAndServes`, `Components/ServingsStepper`, `Components/StepNumber`.
