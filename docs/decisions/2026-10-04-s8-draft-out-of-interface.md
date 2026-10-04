# The Ask draft stays inside the Chat chunk

- Date: 2026-10-04 (S8, Chat and Ask)
- Context: The plan shares `useChatDraft` between the Chat composer and the "+" sheet's Ask field.
  Exporting it from `src/domains/chat/index.tsx` put `draft.ts` in the first chunk, and
  `check-dist` allows a lazy room only its interface, its action metadata and `status.ts` up front.
- Decision: The draft is not exported. The "+" sheet reaches it through the `PlusAskField` slot,
  a lazy door that loads with Chat, so the composer and the "+" field share one draft without the
  shell importing it. The draft is one person's in one household and survives a reload there
  (`localStorage` under that scope, best effort; 2026-10-04-s8-chat-scope.md).
- Consequence: No package imports the draft. A package that wants to prefill Ask runs `ask_buna`
  or `open_ask` instead of writing the draft.
