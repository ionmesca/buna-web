# The page offers its tools to an agent in the browser

Date: 2026-12-27

## Context

An agent can use Buna two ways. It can connect to the MCP server with its own sign-in or key and work
with no page open. Or it can work in a browser where the person is already signed in. In the browser it
could only read the screen and press buttons, although ADR 0005 had prepared every action to be a
WebMCP tool. The actions alone were not enough: they name things by id, and the page shows no ids.

## Decision

- In a browser with WebMCP (`document.modelContext`), the page registers tools while someone is signed
  in, and takes them back at sign-out. Other browsers never load the code, and there is no polyfill.
- Six reads (`src/app/webmcp-reads.ts`): the plan, the shopping list, the pantry, recipe search, one recipe
  and the collections. They give the ids and versions the actions take.
- 36 actions (`OFFERED_ACTIONS` in `src/app/webmcp.ts`), through the same runner as a click. The
  acknowledgement and Undo show on the page. Forms, setup and Buna's own assistant are left out.
- Signing in and out, people, keys, exports and the account stay `agent: false`: never offered.

## Consequence

- No key and no second sign-in, and also no limit narrower than the person: an agent that may use the
  page may do what these tools do. A read-only agent needs a read-only key on the MCP server.
- It works only while the page is open and signed in. Work with no browser open stays the MCP server's.
- Chrome has WebMCP behind a flag or an origin trial token. No token is set for app.heybuna.com.
- Still only on the MCP server: past conversations and changes, cook history patterns, household context
  (likes, dislikes, notes), planning many meals in one call, and re-syncing the shopping list.

## Trying it

`VITE_FAKE_BACKEND=1 bun run dev`, then an agent with Chrome DevTools MCP started with
`--categoryExperimentalWebmcp --chromeArg=--enable-features=WebMCP`: ask it to open
http://localhost:5173/plan and list the page's tools.
