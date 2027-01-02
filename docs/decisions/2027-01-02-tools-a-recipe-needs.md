# The tools a recipe needs

2027-01-02. The springform tin, before the batter is made.

**Context.** A recipe says which tin it needs in the middle of a step, and a cook finds out with the batter in the
bowl. Cook showed a small grey line of what a step lists ("Large bowl · Whisk · Springform pan"): most of it is in every
kitchen, and a recipe saved from the web had no such line at all. The recipe's page said nothing.

**Decision.**

- **Only what can stop a cook is listed**: a tin, a dish or a machine the steps can't do without, under "You'll need" over the
  ingredients, with its size and how many. Never a bowl, a knife, a pan or the oven. A recipe with nothing special shows
  nothing, and most are like that.
- **In Cook the tin or the pan stands over the ingredients, in the step where it comes up first.** It is out from then on, so
  later steps don't repeat it. Here pans and trays count, too. One takes a row; two or more stand beside each other.
- **It replaces the grey line.** A step's own `equipment` stays in the recipe and is kept by an edit; no screen shows it.
- **The backend reads the tools off the steps' words** (`kitchenTools` on a recipe) and leaves out what it isn't sure of.
  "Blend the tomatoes until smooth" needs a blender; "blend the flour and water until smooth" doesn't say so, and shows
  none. The app draws what it is given and guesses nothing.
- **A size follows the units on show**: 9 inch, 23 cm. As written when the recipe's own are on.
- **Nothing opens yet.** A tin of another size, and "I don't have one", are a later step.

**Consequences.** A Buna whose backend doesn't send `kitchenTools` shows no tools. A new tool needs a picture in
`public/art/kitchen/<key>.webp`; without one it wears the equipment icon.
