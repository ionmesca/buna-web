# Agent tile

An agent by its picture, a square where people are round: in Settings, in Activity, on the connect and approval
pages, in the onboarding and on the Plan's button. One picture for one agent everywhere, on the iPhone too.

- **Its logo** where Buna knows who it is (`src/lib/agent-sites.ts`): picked from Buna's own list, or its site is
  proven. Where others sign in as well (Google's and Cursor's address) the name has to fit too. A program on the
  person's own computer that has no site goes by its name; with a site only the site counts.
- **A kitchen robot of Buna's** for every other agent, a head of card and food. Which of the eight is worked out from
  its name (`faceOf`), so it is always the same one. The iPhone has the same ones in the same order: change both
  together.
- The logo is a picture, never a proof. Who an app is stays with `agentAt`: its name on the approval page and the
  agent that plans. The approval page shows an unknown app's first letter, not a friendly face.
- Decorative. The agent's name stands beside it.
- The logos are their makers' own and only name the agent: no recolouring, no other shape. Files and sources:
  `public/art/NOTICE.md`.
- A new agent: its mark in `AGENT_MARKS`, its site in `SITES`, its picture as `public/art/agents/<mark>.webp`
  (288 px, filling the square), and the same on the iPhone.
