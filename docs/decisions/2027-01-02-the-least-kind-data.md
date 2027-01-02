# The least kind data

2027-01-02. "Aleksandra Wiśniewska-Kowalczyk", a step that is one paragraph with a link in it, and one recipe in the Library.

**Context.** The demo household has short names and tidy recipes. `?demo=worst` gives the same household the longest
things a real one could have, and `?demo=one` one of everything. Words broke in the middle, controls were pushed off, and
a first and a last name became two people.

**Decision.**

- **A name stays as it was typed, on up to two lines.** Not the first name only: "Đặng Thị Ngọc" starts with the family
  name, and allergies stand under it. Fewer faces share a row when names are long (`longestWord`), so no word breaks in
  the middle. One over 30 characters keeps the whole words that fit.
- **Words side by side with a capital are one person**, unless one of them is a name that is known: then it is a list
  without commas, or one more face by the full name. Where it can be read two ways, a face too many, which everyone sees,
  is better than somebody nobody asks about.
- **A web address in a step or a tip is a link by the site's name**, in a new tab, and a press on it is for nothing it stands
  in. One that could pass for another site stays text (`src/lib/links.ts`).
- **What somebody typed about what they can't eat is a green chip like the others.** Tapped off, a rule in their own words
  goes only when the page is left: the kitchen can't be told to write one down again word for word. If that fails, it stays.
- **From two days on a time is in days.** "2 days 6 hr", no minutes.
- **A talk in History is called by what was asked first** (`firstAsked`); the backend says so for talks whose messages are not here.
- **Left as they are:** a dish on the Plan is cut after two lines, its page has all of it; more than ten people are
  refused; History goes back 50 talks.

**Consequences.** A Buna whose backend doesn't send `firstAsked` calls older talks "Just talk", as before. The iPhone app
still gives long times in hours. Look at a new screen with both scenes before it ships.
