# ask_buna reaches the chat stream through a page-bound store

- Date: 2026-10-04 (S8, Chat and Ask)
- Context: `ask_buna` has to stream a turn over `agent/chat/stream`, but `ActionContext` carries
  a tracked Convex port and no chat transport. The runner labels a failure with no port dispatch
  `not_sent`. So when the stream dies after the backend admitted the turn, the runner cannot say
  `unknown`.
- Decision: Chat keeps one framework-free store per page (`src/domains/chat/session.ts`). The UI
  binds it with `bindChatStore(runtime.chat)`, and the handler reaches it through
  `boundChatStore()`. The handler resolves once the backend admits the turn, returning
  `{clientTurnId, queued}`. A refusal comes back with its own code and copy. A turn sent before
  Chat, Ask or "+" has mounted fails with `chat_unavailable` ("Open Chat to ask Buna.").
  `clientTurnId` is the runner's `operationId`, so a retry of the action is a duplicate on the
  backend, not a second question.
- Consequence: Until Chat, Ask or "+" has mounted once on the page, `ask_buna` from anywhere
  else (an agent, a command) answers `chat_unavailable`. Binding at the app root would pull the
  store into the first chunk, against the lazy-room rule. Recommendation for P0.3 or the Lead:
  give `ActionContext` a tracked `chat` port. That lets `ask_buna` report `unknown` honestly and
  run with no Chat UI mounted, and the page-bound store can then go.
