# Buna web

The web app where a household plans meals with its agent, shops, keeps recipes and cooks. It is one
client of the shared Buna backend; the native app is the other.

## Household

**Household**:
The group of people who plan and cook together and share one Plan, Shopping list and Library.
_Avoid_: account, family, team

**Member**:
A person in a household.
_Avoid_: user (in product copy), participant

**Household owner**:
The member who manages a household's members and invites.
_Avoid_: admin

**Instance owner**:
The person who claimed this Buna install; manages its setup. Not necessarily any household's owner.
_Avoid_: admin, superuser

**Owner claim**:
The one-time link that lets the first person on a fresh install become its instance owner.
_Avoid_: signup, registration

**Sign-in code**:
The six digits emailed to a person who chose "Email me a code"; signs them in (making their account
on first use) for ten minutes.
_Avoid_: OTP, magic code, one-time password

**Invite**:
A link that lets a person join one existing household.
_Avoid_: share link (that is a Shopping list link)

**Prepared invite**:
An invite an agent asked for. It has no link until an owner taps Create link.

**Guest**:
Someone who opened a Shopping list link. They check things off without an account. (The animals at the
sign-in page's table are called guests in its own files only.)

**Edition**:
Whether this install is Buna Cloud or self-hosted; decides what billing and keys look like.
_Avoid_: plan (taken), tier

**Hosted plan**:
Cloud Free or Cloud Plus: what a household on Buna Cloud gets each month (messages, imports), how
many recipes it can keep, and pays for Plus. Settings calls its page Plan and payment; everywhere else "plan" is
the meal plan. Pack credits top a hosted plan up and outlast the month.
_Avoid_: subscription tier, billing plan

**Instance setup**:
The instance owner's checklist for a self-hosted install (keys, email, agent).
_Avoid_: onboarding (that is a person's first run)

**Your own agent**:
The agent a person already uses (Claude Code, Codex, Cursor…) on a Buna without the assistant. It connects with a
**key** made in Settings, Agents, acts as that person, and its changes carry the key's name in Activity.
_Avoid_: bot, integration, token (that is the paid app's manual token)

**Kitchen**:
What a person's own agent writes down when it sets a new household up: who eats, what they can't eat, what
they like, and the first dinners. A **guess** in it is something the agent assumed and nobody has said yet.
_Avoid_: profile, preferences

**Onboarding**:
A new household's first run: who plans with them, who eats here, what they would eat. It ends in the first dinners.
_Avoid_: setup, wizard

**Agent** (onboarding):
Whoever plans with this household: the assistant a person already talks to (ChatGPT, Claude…), connected with one
message, or Buna's own. One agent plans for everyone; the others who eat here need none.
_Avoid_: bot, AI, copilot

**Kitchen**:
What is known about who eats here: the people, each with a picture and what they can't eat, what they like, and what
the agent only guessed. An allergy is never a guess.
_Avoid_: profile, preferences (that is Settings' page)

## Plan

**Plan**:
The household's rolling horizon of upcoming and past meals. Never a fixed week.
_Avoid_: week, calendar, schedule, thisWeek (legacy code name)

**Horizon**:
How far ahead the Plan shows; it starts at 7 days and grows on demand.
_Avoid_: week, range

**Slot**:
One meal occasion on one day (Tuesday dinner); holds one or more dishes.
_Avoid_: event, entry

**Dish**:
One recipe served in a slot. The dish is the unit a row shows and a status applies to.
_Avoid_: meal (when you mean one dish)

**Meal type**:
Breakfast, lunch, dinner or snack.
_Avoid_: course

**Suggested / Planned / Cooked / Skipped**:
The states a dish shows: proposed by the agent, accepted or swapped in, cooked, skipped.
_Avoid_: pending, confirmed, done

**Alternative**:
Another dish the agent offered for the same slot; a swap picks one.
_Avoid_: option, variant

**Move**:
Taking a meal to another day or meal type through the backend's one move door; its groceries go
with it and nothing is asked for again. Onto a slot that already holds a meal, the two trade places
(not an Alternative swap). A cooked meal never moves.
_Avoid_: reschedule, re-add, drag

## Library

**Library**:
The household's saved recipes.
_Avoid_: cookbook (legacy code name), recipe box

**Collection**:
A named, household-made group of recipes inside the Library.
_Avoid_: folder, list, tag

**Import**:
Bringing a recipe in from a link, a photo or text, with a review before it is saved.
_Avoid_: scrape, upload

**Save** (from the catalog):
One press on a recipe at heybuna.com/catalog puts it in the Library as the catalog has it, and opens
it. No review, and it uses none of the month's imports.
_Avoid_: import, copy, fork

**Import note**:
The one note an import leaves on the recipe it saved, saying what Buna did beyond reading the
source (wrote the steps, found no method, estimated the amounts). Closed for good once read.
_Avoid_: warning, banner, readiness

**Estimated amount**:
An ingredient amount Buna filled in for an import because the source did not say it. Reads
"about 6 tbsp"; editing the line makes it the cook's own.
_Avoid_: guess, approximate, AI amount

## Recipe and cooking

**Recipe**:
A dish's ingredients, steps and facts.
_Avoid_: card

**Read page**:
The recipe page a person reads.
_Avoid_: detail page, recipe view, RecipeDetail (legacy code name)

**Recipe editor**:
Where a person changes a recipe by hand: its title, serves, ingredients, steps and tips. Opened
from the Read page's menu (Edit recipe) and the import note's Edit.
_Avoid_: edit form, edit mode

**Cook mode**:
The step-by-step view used while cooking.
_Avoid_: cooking view, guided mode

**Part**:
A named stretch of a recipe ("Crust", "Filling") that its ingredients and steps belong to. Cook counts steps within it.
_Avoid_: section (the code's field name), group

**Kitchen tool**:
A tin, a pan or a machine a recipe's steps name ("Springform tin, 23 cm"). "You'll need" lists those a cook can't do without.
_Avoid_: equipment (the code's field for a step's own list), utensil

**Done**:
The moment a person finishes cooking; it shows the dish, records the cook and asks how it was.
_Avoid_: complete, finish screen

**In hand**:
A cook that was begun and put down for a moment. Its pill leads back to it, its timers go on.
_Avoid_: active cook, session, minimised

**Plate**:
The Plate Studio artwork shown for a recipe with no picture at all: no photo, and none the backend
drew from its ingredients.
_Avoid_: placeholder, B tile

**Units lens**:
The measurement system one device shows amounts in, without changing the recipe.
_Avoid_: unit setting, conversion mode

## Shopping

**Shopping**:
The screen and its list of things to buy.
_Avoid_: groceries (that is the contents)

**Grocery**:
One item to buy on the Shopping list.
_Avoid_: shopping item, product

**Pantry**:
What the household already has at home.
_Avoid_: inventory, stock

**Staple**:
A pantry item the household usually keeps.
_Avoid_: basic, essential

**Pantry exclusion**:
A grocery left off the list because the pantry already has it ("Already in your pantry").
_Avoid_: filtered item

## Agent

**Buna**:
The household's agent. Its replies carry no speaker label.
_Avoid_: assistant, bot, AI

**Chat**:
The room where a person talks with Buna by typing.
_Avoid_: assistant, messages

**Ask Buna**:
Sending words to Buna from anywhere (the + sheet field, the Ask panel).
_Avoid_: prompt, query

**Talk to Buna**:
A voice session with Buna.
_Avoid_: voice mode, call

**Reading**:
What a voice session shows: idle, listening, working or speaking.
_Avoid_: voice state, mode

**Session**:
One sitting of chat; earlier sittings are History.
_Avoid_: conversation, thread (in the UI)

**Turn**:
One message from a person and Buna's response to it.
_Avoid_: exchange, request

**Photo**:
The one picture a person sends with their words in Chat, such as a receipt or a fridge shelf.
Evidence for Buna to read, never permission to change anything.
_Avoid_: attachment, image, upload (in the UI)

**Receipt**:
The confirmation of a change Buna or a person made, with Undo when it can be reversed.
_Avoid_: notification, log entry

**Run**:
The group of changes one turn or one action made; Undo works per run.
_Avoid_: batch, transaction

**Result card**:
A recommendation, proposal or receipt shown in Chat.
_Avoid_: widget, tool result

**Recommendation**:
A recipe Buna suggests, which a person can accept into the Plan.
_Avoid_: suggestion

**Proposal**:
A change Buna suggests that waits for a person's yes.
_Avoid_: suggestion, draft

**Approval page**:
Where a person answers an app or a tool in a terminal that asks to use their Buna: Allow, Not now, or
only look. The page names an app only when the address its answer goes to proves who it is.
_Avoid_: consent screen, authorize page

**Memory**:
What Buna knows about the household, kept in its context documents.
_Avoid_: profile, settings

## App frame

**Room**:
One of the four top-level places: Plan, Shopping, Library, Chat.
_Avoid_: tab, page, section

**Room options**:
What a room can do, behind its name on a phone. The desktop has the same things in its header.
_Avoid_: settings, overflow menu

**Household menu**:
The menu behind the household's name in the sidebar, and behind the person's own picture on a phone:
Settings, Household, Agents, Sign out.
_Avoid_: account menu, profile

**Deep page**:
A page under a room (a Read page, a collection, Activity).
_Avoid_: detail, subpage

**+ sheet**:
The room-aware sheet of tiles for the room's main actions, plus the Ask field.
_Avoid_: FAB, create menu, quick add

**Tile**:
One action in the + sheet.
_Avoid_: button, card

**Action**:
A named thing a person, or an agent in the browser, can do, such as `toggle_shopping_item`.
_Avoid_: command, handler, tool (the backend's MCP word for the same thing)

**Phase**:
The part of the household's food loop an action serves: orient, plan, shop, cook or review.
_Avoid_: category, stage

**Screen context**:
What the current screen shows, published read-only so an agent in the browser can read it.
_Avoid_: page state, store

**Remembered screen**:
A room drawn on a cold open from the last live answers this account saw on this device, until the
live ones arrive, drawn before the session answers (a presumed session). Paint-only: a change asked
for meanwhile waits for live data. Wiped on sign-out.
_Avoid_: cache, offline mode, snapshot (native's word for the same thing)

**Acknowledgement**:
The one visible answer to a change: a toast, an undo bar or a receipt strip.
_Avoid_: snackbar, alert

**Doodle**:
A Buna hand-drawn illustration, used in empty states and on Done.
_Avoid_: illustration, clipart

**The b**:
Buna's logo: one solid, rounded b. It is also the loader.
_Avoid_: B mark, logo icon, beet

**The name**:
"buna" as it is drawn. It stands alone, never beside the b.
_Avoid_: wordmark

## Words for acts

One verb per act, on every screen. `scripts/check-copy.ts` holds the ones a script can.

**Mark as cooked**:
Recording that a dish was cooked, from any menu or sheet; the receipt is "Marked as cooked". "I made
it" only answers "Did you make this?", and Cook mode ends with "I cooked it".
_Avoid_: mark as made, mark cooked, I cooked it already

**Import**:
The one label for bringing a recipe in ("Import recipe" where it stands alone).
_Avoid_: from a link, bring

**Remove / Clear / Discard**:
Remove takes a thing off a plan, a list, a collection or a household. Clear empties what is checked,
chosen or typed. Discard throws away edits not saved.

**Archive / Delete**:
Archive puts a thing away, and Restore brings it back. Delete is for good, or for the thing itself.

**Leave / Revoke / Stop / Skip**:
Leave takes yourself out of a household. Revoke ends a token's or an invite's access. Stop ends
something running. Skip passes on a meal or a step.

**Retry**:
The button that tries again after "Couldn't X". "Try again." only closes an error's sentence.
_Avoid_: reload, please try again

**No matches**:
A search or a filter that finds nothing.
_Avoid_: no results, nothing matches

**View recipe**:
Opening a recipe from a meal, a card or a message.
_Avoid_: open recipe, see recipe
