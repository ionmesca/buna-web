# URL-addressable state

Status: accepted, 2026-10-03

Anything a link, a shortcut or an agent might target lives in Zod-validated route params and search
(Plan tab, view and filters, the open meal, Shopping tab and grouping, Library view and query, the recipe
source and servings, the Cook step, the Chat session, Settings section, task sheets such as add-meal and
import). Defaults are stripped from the URL. Ephemeral UI state (the palette, the + sheet's open state,
hover, the row cursor) stays out of it. Search params are the state: no effect syncs them into local
state.
