# Buna's catalog

`recipes.json` holds Buna's recipe catalog in the format of [AGENTS-RECIPES.md](../AGENTS-RECIPES.md).
`bun run self-host:catalog` adds it to a self-hosted Buna (see [INSTALL.md](../INSTALL.md)). Each recipe
credits the page, video or app it came from. The photos are Buna's own, served from heybuna.com, and
free to reuse under CC BY 4.0 (`public/art/NOTICE.md`).

`pictures.json` names the food each of Buna's ingredient pictures shows, so recipes, the shopping list
and the pantry can show them (`self-host/convex/lib/pictures.ts`). The pictures are served from
heybuna.com and free to reuse on the same terms. Many of the names come from the open
[Ingredient Atlas](https://github.com/ionmesca/ingredient-atlas) (CC0).

`about.json` holds what heybuna.com's public catalog says of each of these recipes: a summary, the meal, the
minutes, diets and allergens. Agents choose from it (`self-host/convex/lib/bunaRecipes.ts`). Anyone can
rebuild it with `bun scripts/build-self-host-about.ts`; do so whenever `recipes.json` changes.

Maintainers rebuild the other two from the private repositories:
`bun scripts/build-self-host-catalog.ts --records <buna-catalog>/records` and
`bun scripts/build-self-host-pictures.ts --catalog <buna-catalog> --site <buna> --atlas <ingredient-atlas>`.
