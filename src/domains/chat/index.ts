/**
 * Chat and Ask: thread, composer, result cards, receipts and Undo.
 *
 * This file is the domain interface: other modules import only this file
 * (.dependency-cruiser.cjs), and it holds at most 12 exports (scripts/check-budgets.ts).
 * Owner: S8. Words: CONTEXT.md.
 *
 * Interface stub by P0.3: the signatures are the contract other packages build against; the
 * bodies are placeholders and interface.test.ts holds the expected behaviour as test.fails.
 * The owner implements the bodies and drops `.fails`.
 */
// Chat is a lazy room: this file holds metadata and small shared hooks only, never its screens.
export { type ChatDraft, createChatDraft, useChatDraft } from "./draft"
