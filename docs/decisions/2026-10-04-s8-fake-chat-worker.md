# The fake backend has a stand-in for the chat worker

- Date: 2026-10-04 (S8, Chat and Ask)
- Context: Scripted chat (`createScriptedChat`) plays the stream, but nothing on the fake backend
  writes the rows the backend's chat worker persists. Without those rows, durable-wins and Undo
  cannot be tested.
- Decision: The fake-only mutation `fake/chat:recordTurn` writes the user row and the reply. For
  each applied action it writes a real slot and change-log entry, so `undo_run` works. Tests and
  stories call it through `recordChatTurn` after a scripted turn plays
  (`fixtures/household/chat.ts`, `scriptedTurns`).
- Consequence: The name is outside the `agent/*` namespace, so it cannot be mistaken for a real
  function. It exists only on the fake backend.
