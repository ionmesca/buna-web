# The Library has one plain filter

Date: 2027-01-02. Status: accepted (owner).

## Context

The Library was narrowed by a sentence: "We have some time and things in the fridge, and feel like anything",
with a menu in each gap, and by a funnel beside the search for tags. In daily use the sentence took half of a
phone's first screen before a single recipe, and there were two places to look for a filter.

## Decision

- One funnel beside the search holds everything: Time, Main ingredient, Cuisine and Tags, as chips in the
  app's one filter drawer. Only what some recipe answers to is offered. A tag that is an
  ingredient's own name ("Chicken") is left out: the ingredient finds the same and more.
- Within a group the choices add up, between groups they narrow. Time is one choice at a time.
- Each choice starts with a picture that says it before the word does: the food itself, one typical dish of a
  cuisine (`src/domains/library/cuisines.ts`), a clock face filled by the time. They stand in equal columns. Tags are the
  household's own words, so they have none, and a cuisine without a dish gets the globe.
- The pictures are food, never flags: Mediterranean, Asian or Middle Eastern cooking has no flag, and flags look
  alike at this size. Every cuisine Buna's own recipes are filed under has a dish of its own, except International.
- A recipe's cuisine is free text. "italian", "Italian" and "Italian-inspired" are one cuisine, and one choice. "None",
  "Other" and "Home-style" are no cuisine.
- What applies stands over the recipes, each with its own ✕, and a Clear for all.
- The fortune cookie ("Surprise me") is a round button beside the funnel, so it picks from what the search and
  the filter leave. With one recipe or none left it is dimmed.

## Consequence

The page starts with recipes. Links keep working: `time`, `evening`, `cuisines`, `tags`, and `food`, which now
takes several and still reads one (`food=fish`).
