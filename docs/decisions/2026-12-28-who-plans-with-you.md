# Onboarding starts with the agent, and the agent does the asking

2026-12-28. Replaces the steps and actions of [2026-10-04](./2026-10-04-s2-onboarding-actions.md).

**Context.** The first session asked four questions of its own and ended in a plan nobody had chosen. Most people
who come to Buna already talk to an assistant that knows their family. What they need is that assistant in Buna,
without having to know what a server or a connector is.

**Decision.**

- **Who plans with you?** ChatGPT, Claude, Buna's own, or another one. One agent plans for everyone, so it is asked
  once. Skipping costs nothing.
- **One message connects any of them.** The person pastes it; the agent adds Buna, or says which click comes next, then
  sets the kitchen up from what it knows and asks only what it must. The clicks from Settings, Agents are one
  press away. The page never moves on by itself: it shows the people arriving. An agent may be connected without the
  tool that sets a kitchen up (the host decides who has it), so the page goes by the connection: it says that the agent
  is in, and Buna asks its own two questions.
- **Buna's own asks two questions:** who eats here, and what somebody can't eat. An allergy is always asked or said,
  never guessed, and typed words count without a press on Add. An agent that set the kitchen up without asking about
  allergies leaves that question to Buna. One it only assumed is asked by name ("Can Leo eat shellfish?"), and nobody
  goes on without an answer.
- **Every answer is saved the moment it is given.** A food goes on or off with the tap, a word once its field is left, a
  name once its sheet is closed. What was given and hasn't arrived yet is shown on top of what the kitchen knows, and
  nothing about people or foods waits in the browser. Answers go out one after the other, in the order they were given.
  Three earlier versions collected the answers and sent them with
  Next. Each of them could lose an allergy: to an agent writing meanwhile, to a page left early, to a name that moved.
- **A food that couldn't be saved doesn't go from the page.** It stays where it was tapped, a line says whose it is and
  why, and the main button tries again before it goes on. Every page before it says so, too, and Skip tries once more:
  nobody leaves without having read it. Whoever is removed and comes back by Undo comes back with it. Anything else that is refused (a name, a food taken off) leaves
  the kitchen as strict as it was, so it only says so.
- **Only what changed is sent**, never a whole list: this food on, that one off. An allergy an agent adds while a page is
  open stays, and so does a line somebody wrote about a person without a card.
- **People are who they are by where they sit, never by their name.** The sentence only adds people, and is empty again
  once they sit down. Whoever sits there is tapped to put their name right or to remove them. A first version read both
  from the sentence and had to guess who "Noah" had been; a wrong guess took an allergy to somebody else.
- **Removing somebody is its own act, with Undo.** They leave with everything known about them, and one Undo brings all of
  it back. Nobody leaves by being left out of a list.
- **Next on the food page says "we were asked".** It names everybody who was on the page, waits for the answers that are
  still on their way, and stops when a new guess of an agent's is open. Until then an empty card means "not asked yet",
  not "eats everything".
- **Everyone** puts a food on each of them, and a second tap gives back what each had. It holds for whoever joins later
  as long as everybody has it.
- **A step is checked once, on arrival.** From then on only the person moves, whatever the agent does meanwhile.
- **Choosing dishes is the questionnaire.** Twelve dishes, none with a food somebody here can't eat, those already
  planned with the agent first. One of those that somebody can't eat stays in sight, says who, and is only planned when
  it is tapped; one that is taken off is not planned either, nor one that turns out to clash after it was ticked. The
  first three become dinner; all of them say what this household likes. "Choose for me" suggests three and teaches
  nothing. Asked again it keeps the same three, unless what somebody can't eat has changed since.
- **Your kitchen** shows what is known and what was only guessed. One press puts it right. What they like, or don't, and
  no dish stands for is typed there or under the dishes. An allergy typed as a taste is turned away: it has its own place.
- **A rule in somebody's own words is theirs.** "Eggs only baked" stands on their card as they said it and goes with a
  tap, by exactly those words, so one an agent added meanwhile stays. What Buna can't fully look for in a recipe is named
  as "Check yourself": it may still warn, so the page never says that it doesn't.
- **Everyone is an animal with their name under it**, handed out in a fixed order, never by a name or by looks. A press
  changes it; faces are in the choice.

**Consequences.** The backend has `kitchen:*` and `kitchenDinners:*` modules, and its set-up tool writes the same things
as the two questions. The dishes are chosen for what somebody can't eat; when that changes, the page asks for them to
be chosen afresh before it shows any. Choosing again after going back, for up to an hour, first undoes the earlier
choice, and a request whose answer got lost is sent again under its own id. Leaving with nothing planned writes the skipped
answer, or the session gate would send the person back. An install without the assistant still goes straight in.
