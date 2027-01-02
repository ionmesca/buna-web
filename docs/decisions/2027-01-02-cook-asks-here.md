# Cook says what a step takes, and answers where the hands are

2027-01-02. The step as it is read from the stove, and Buna beside it. Replaces the chips on a step and the ingredients'
side sheet of [s7-cook-ui](./2026-10-04-s7-cook-ui.md).

**Context.** A cake with a crust, a filling and a sauce uses butter and sugar three times. Cook showed each step's
ingredients as small chips, a list of everything beside them, and one long row of steps, so it took a second look to know
which sugar was meant and how much a "stick" is. And a question meant leaving the step: find the chat, explain which
recipe and which step, and find the way back.

**Decision.**

- **A step names its ingredients in rows, big enough to read standing**: picture, name, amount, and the same amount in the
  recipe's other measure under it ("113 g", "1 stick"). It says "in all" when other steps take of the same line
  ([2026-12-01](./2026-12-01-cook-shared-amounts.md)). Nobody rewrites the recipe's steps.
- **More than four stand two beside each other**, smaller, the amount under the name: most recipes have a step like
  that, and in rows it would push the next one off a phone. Their notes show once they are opened.
- **A recipe in parts is counted part by part**: "Filling, 2 of 4". The line of steps has a gap between parts. With
  several dishes in a dinner the title stays the dish and the count is the dish's, since two levels of place are one too
  many. Beside the steps stand only the ingredients of the part that is on. Everything else is behind "2 of 4".
- **The instruction itself asks.** A tap on its words opens the question for that step; the Ask button, the field beside
  the steps and the A key do the same. Nothing is sent by the tap, so one made by accident costs a swipe down. A
  scroll is not a tap, and selecting words is neither.
- **The step stays in sight.** A phone's sheet ends under the instruction; a desktop asks in the ingredients' place.
- **What is asked says where**: the recipe, the step or the ingredient, the servings and the units. It is the one
  household chat, so Chat has it, too, with the place under the words. Cook only shows what was asked at this very step in
  this sitting.
- **Three questions stand ready**, and no more: one to look at with the camera where a step has a clock ("Is it done?"),
  "How do I do this?" and "Something looks wrong". At an ingredient: "I don't have this" and "This looks wrong".
- **Moving on closes a question nobody has asked.** One that is being talked about stays beside the steps, under its own
  step's name, while the hands go on.
- **An ingredient opens close up**: its picture, both measures, its note, and where else the same food goes ("Crust 25 g,
  Filling 200 g"), which is the question behind most wrong amounts.
- **Cook's field has a camera and no call.** A call would not know the step. A call that is already up keeps its face
  in Next's row, and Ask shrinks to its icon.

**Consequences.** The words typed in Cook are that place's own draft, apart from Chat's. A stretch of
steps without a part keeps the recipe's own step numbers. A Buna without an assistant still
opens an ingredient and offers no question; where the month's messages are used up, asking says so, under what was
already answered. An older backend ignores the place and answers
the words alone. I opens the ingredients on any width, in the same sheet as the steps.
