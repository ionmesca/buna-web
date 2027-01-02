# The tools a recipe needs

2027-01-02. The springform tin, before the batter is made.

**Context.** A recipe says which tin it needs in the middle of a step, and a cook finds out with the batter in the
bowl. Cook showed a small grey line of what a step lists ("Large bowl · Whisk · Springform pan"): most of it is in every
kitchen, and a recipe saved from the web had no such line at all. The recipe's page said nothing.

**Decision.**

- **Only what can stop a cook is listed**: a tin, a dish or a machine the steps can't do without, under "You'll need", with
  its size and how many. Never a bowl, a knife, a pan or the oven. A recipe with nothing special shows
  nothing, and most are like that.
- **It stands between the ingredients and the steps.** It stood over the ingredients first, and pushed down what people open
  a recipe for. Right before the steps is where a cook gets things out. On a phone they stay in one row: three
  share its width, and four or more scroll sideways with the next one showing; a second row pushed the steps off the screen. On a computer they fit.
  Of 501 catalog recipes five need more than two, and none more than four.
- **In Cook the same tools stand over the ingredients, in the step where each comes up first.** It is out from then on, so
  later steps don't repeat it. One takes a row; two or more stand beside each other.
- **Everyday pots, pans and trays never show, in Cook either.** They did at first, and it read as chance: "large skillet"
  showed a pan and "large pan" none, and "a deep pan or Dutch oven" drew the one the cook may not have. So the rule is one
  a cook can guess: a tool shows when your usual pots and pans won't do, and nothing there nearly always means nothing special.
- **It replaces the grey line.** A step's own `equipment` stays in the recipe and is kept by an edit; no screen shows it.
- **The backend reads the tools off the steps' words** (`kitchenTools` on a recipe) and leaves out what it isn't sure of.
  "Blend the tomatoes until smooth" needs a blender; "blend the flour and water until smooth" doesn't say so, and shows
  none. The app draws what it is given and guesses nothing.
- **A size follows the units on show**: 9 inch, 23 cm. As written when the recipe's own are on.
- **Nothing opens yet.** A tin of another size, and "I don't have one", are a later step.

**Consequences.** A Buna whose backend doesn't send `kitchenTools` shows no tools. A new tool needs a picture in
`public/art/kitchen/<key>.webp`; without one it wears the equipment icon.
