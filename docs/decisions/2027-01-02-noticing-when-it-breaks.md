# Noticing when it breaks

2027-01-02.

**Context.** The app is open to anyone now, and nothing recorded an error in somebody's browser. A page that
stays empty for one kind of phone could go on for weeks. The app shows a household's food, names and
allergies, its first load is full, and anyone can run their own copy.

**Decision.**

- **One small file, outside the app** (`public/trouble.js`). It runs before the app, so it also hears of a first
  load that fails, and it adds nothing to the bundle. The app's own code only calls `bunaTrouble` where it
  catches a fault itself: the error page, and most places that say "Something failed on our side".
- **Never words, never who.** An error's message can quote a recipe or a name, so it stays in the browser. What
  goes is the class of the error, a name from a short list for what kind it is, up to four places in our built
  files, and the screen with every id taken out. No account, no cookie, nothing kept on the device.
- **Off unless asked for.** Only a build with `VITE_BUNA_TROUBLE=on` loads the file, and it writes to the backend
  that build talks to (`/web/trouble`). `vercel.json` asks for it. A self-hosted Buna and the demo don't load
  it; someone who deploys this repository on Vercel with their own backend asks that backend, which has no
  such address. A build pointed elsewhere by `config.js` stays quiet. So no copy tells Buna of its faults.
- **Not everything.** Lost connections, refusals, and errors from browser extensions are left out. One fault is
  sent once per visit, ten at most, though an empty page and the error page always are.

**Consequence.** A place such as `plan-t6PnCJW1.js:1:2345` names built code. The map beside that file
(`/assets/plan-t6PnCJW1.js.map`) gives the source line, on the deployment that was live that day: the file's
name changes with its content. A new word in an address goes in the list in `trouble.js`; a test says so.
