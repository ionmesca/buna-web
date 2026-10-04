/**
 * Chat and Ask: thread, composer, result cards, receipts and Undo.
 *
 * This file is the domain interface: other modules import only this file
 * (.dependency-cruiser.cjs), and it holds at most 12 exports (scripts/check-budgets.ts).
 * Owner: S8. Words: CONTEXT.md.
 */
// Chat is a lazy room: this file holds metadata and small shared hooks only, never its screens.
import { chatActionList } from "./actions"

/** Every Chat action, for the catalogue (src/app/catalog.ts). */
export const chatActions = chatActionList

export { type ChatDraft, createChatDraft, useChatDraft } from "./draft"
