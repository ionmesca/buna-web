# Install your own Buna

This guide is written for you and for a coding agent working for you (Claude Code, Codex, Cursor or
similar). To hand it over, open this repo in your agent and say:

> Install my own Buna by following self-host/INSTALL.md. Ask me before anything that costs money or
> needs my login.

Your own Buna is the Buna web app plus a small backend that runs on [Convex](https://convex.dev). It
plans meals, keeps your recipes, cooks step by step with timers, and keeps one shopping list for your
household, live on every device. It has no built-in assistant, voice or link import. Your own agent
plans meals and adds recipes instead (see [AGENTS-RECIPES.md](AGENTS-RECIPES.md)). How it works: [README.md](README.md).

## For the agent: ground rules

- Ask the person one question first: **"Just try it on this computer, or run it for your household?"**
  Then follow route A, or route B or C.
- Never ask the person to paste a password, key or token into the chat. `bun run self-host:setup` makes
  the one secret Buna needs and keeps it on the backend. A login the person needs (Convex, a host) they
  do themselves, in their browser or terminal.
- The claim link that setup prints makes whoever opens it first the owner. Show it to the person only;
  never open it yourself, post it anywhere or put it in a file.
- Every step below is safe to run again, except making the project (route B, step 2): a second run makes
  a second project. When a step fails, read its output: it says what to do.
- Do not deploy to a Convex deployment you did not create for this person. Setup refuses Buna's own.

## What you need

- Git, [Bun](https://bun.sh) 1.3.14 or newer, Node 22.12 or newer (`bun -v`, `node -v`).
- This repo, cloned, and its packages: `bun install`. That is all: setup builds the app.

## Route A: try it on this computer (no account, 5 minutes)

Runs everything on this machine. Your data stays in this folder (`.convex/`). Not for daily use: it
stops when the computer does, and phones on your network can't reach it.

In one terminal, start the backend and leave it running (it stops when this command stops):

```sh
npx convex dev
```

Pick "Start without an account", then say yes to "Continue?". Without a terminal, as when an agent runs
it, it asks nothing. If you are logged in to Convex, it asks for a project instead: stop it, and run
`CONVEX_AGENT_MODE=anonymous npx convex dev` (in PowerShell, `$env:CONVEX_AGENT_MODE="anonymous"` first). If it
ever offers to link this Buna to your account, say no. Wait until it says `Convex functions ready!`.

In a second terminal:

```sh
bun run self-host:setup        # builds the app, puts it on that backend, prints your claim link
```

Open the claim link, enter your name, email and a password, and you own this Buna. It is at the address
setup printed, usually http://127.0.0.1:3211. To use it again later, run `npx convex dev` in this folder;
if it shows another address than before, run setup again.

## Route B: Convex cloud (free plan, for your household)

The app and the backend both run on Convex, at one address: `https://<name>.convex.site`. Nothing else to
host. Convex's free plan holds about 0.5 GB of data and 1 million calls a month, far more than a
household uses. It stops rather than bills you if you go over.

1. The person makes a free account at https://dashboard.convex.dev, then logs in once, in their own
   terminal: `npx convex login`. The code it shows lasts 5 minutes; if it runs out, run the command
   again. The login goes to the account the browser is signed in to: to use another one, open the link in
   a private window.
   An agent without that login can instead make a temporary project by following
   https://convex.dev/auth.md. The person must claim it with the link it gives within 5 days, or it is
   deleted with its data.
2. Make the project, once: `npx convex dev --once --configure new` (name it, for example, `buna`). An
   agent, which can't answer the questions, adds
   `--team <team slug> --project buna --dev-deployment cloud`; the slug is in the dashboard's address.
   Convex gives every project two deployments. This makes the dev one, which stays empty; your household
   uses the production one, which is what `--prod` means from here on.
3. `bun run self-host:setup --prod`. It takes about two minutes.
4. Open the claim link it prints. On a phone, add the page to the home screen.

## Route C: your own server (Docker)

For people who already run a home server. Convex's backend is open source and runs in Docker.

1. Follow Convex's self-hosting guide to start the backend and its dashboard:
   https://github.com/get-convex/convex-backend/tree/main/self-hosted. Put it behind HTTPS.
2. Generate an admin key there (`docker compose exec backend ./generate_admin_key.sh`) and write both
   values in this repo's `.env.local`, which git ignores. If you tried route A here first, remove the
   `CONVEX_DEPLOYMENT` line from it. The person types or pastes the key into the
   file themselves:

   ```sh
   CONVEX_SELF_HOSTED_URL=https://convex.your-server.example
   CONVEX_SELF_HOSTED_ADMIN_KEY=...
   ```

3. `bun run self-host:setup` (no `--prod`: a self-hosted backend has one deployment). The app is then at
   the backend's HTTP actions address, `CONVEX_SITE_ORIGIN` in its settings.
4. Open the claim link.

## The app somewhere else

To use your own domain, or a web host you already have, say where the app will live:

```sh
bun run self-host:setup --site-url https://buna.example.com      # add --prod on route B
```

Setup then builds the app into `dist/`, with a `config.js` that points it at your backend. Upload `dist/`
there, now and after every update: every unknown path must fall back to `index.html` (`vercel.json` has the rules this
repo uses), and don't cache `config.js` for long. Setup remembers the address on later runs;
to go back, pass the backend's own address as `--site-url`.

## Check that it works

```sh
npx convex run admin:status          # add --prod on route B
```

`claimed: true` once the owner has signed up; `secretSet: true`; `siteUrl` is the app's address. Then,
in the app: write a recipe, plan it, and see its groceries on the shopping list.

## Add Buna's recipes

Once the owner has claimed the Buna, fill its library with Buna's catalog: 259 recipes, each crediting
its source, with photos served from heybuna.com. In the app, press **Add Buna's recipes** in the empty
Library, or under +. From the command line:

```sh
bun run self-host:catalog            # add --prod on route B
```

Doing it again, either way, adds only what is missing. Leave it out for an empty library. Write a recipe,
under +, adds your own.

## Connect your own agent

In the app: Settings › Agents, pick yours under **Connect an agent**, **Create key**, and paste what it copies where it
says. The person does this themselves, or pastes it to you: the key opens their household. Then **Plan
ahead** in the app has the words to send. What an agent can do: [AGENTS-RECIPES.md](AGENTS-RECIPES.md).

## Running it

On route B, add `--prod` to every command below (`npx convex run --prod …`, `npx convex export --prod …`,
`bun run self-host:setup … --prod`); without it they act on the empty dev deployment.

| Task | How |
| --- | --- |
| Add someone to the household | Settings › Household › Create invite link, then send them the link |
| Someone forgot their password | `npx convex run admin:setPassword '{"email":"…","password":"…"}'`, run by the person in their own terminal; it signs them out everywhere |
| Back up everything | `npx convex export --path buna-backup.zip` |
| Update to a newer Buna | `git pull && bun install && bun run self-host:setup`; with your own web host, then upload `dist/` again. On route A, `npx convex dev` must be running and say `Convex functions ready!` before setup |
| Add recipes from a newer catalog | `bun run self-host:catalog` after `git pull` |
| A new claim link (nobody claimed yet, or everyone in the household deleted their account) | `npx convex run admin:claimLink` |

## When something goes wrong

| What you see | What to do |
| --- | --- |
| The page is titled "Convex Static Hosting", or shows a Setup screen naming `convexUrl` | Run setup again; with your own web host, then upload `dist/` again |
| Sign-in says the email and password don't match, for everyone | `admin:status` shows `secretSet: false`: run setup again |
| Ingredients show a symbol instead of a picture | Buna has pictures of about 1,200 foods, served from heybuna.com. If none show, your Buna is older than they are: update it, as above |
| "That link isn't valid" on an invite | The link was mistyped, used or revoked: make a new one |
| Sign-in fails on your own host only | `--site-url` was not the site's exact address: run setup again with it |
| `npx convex dev --once` asks to log in on a server | Use route B (log in once) or route C |
