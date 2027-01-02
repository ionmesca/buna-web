# Agents starts with your assistant, not with the text to paste

2026-12-28. Since then the page is Settings › Agents and its cards are the steps of one panel, "Connect an
agent" ([one system](2026-12-27-one-system.md), 21); the order stands.
The hosted address is `https://mcp.heybuna.com/mcp` since January 2027; the one below still works.

**Context.** Native opens "Connect an agent" with a prompt to paste, then a card per assistant with
ChatGPT first. The prompt is written for agents that can edit their own settings, which the Claude,
ChatGPT and Grok apps cannot, and most ChatGPT plans cannot add Buna at all.

**Decision.** The cards come first, starting with Claude, ChatGPT and Grok, each with three steps and
the address. The prompt follows. On app.heybuna.com the address is `https://heybuna.com/mcp`; a copy
served anywhere else names its own backend, so nobody's agent ends up at someone else's Buna.

**Consequence.** The steps name buttons in other companies' apps. When one of them changes, change
`src/domains/settings/agent-setup.ts`.
