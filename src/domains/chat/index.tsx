/**
 * Chat and Ask: thread, composer, result cards, receipts and Undo.
 *
 * This file is the domain interface: other modules import only this file
 * (.dependency-cruiser.cjs), and it holds at most 12 exports (scripts/check-budgets.ts).
 * Owner: S8. Words: CONTEXT.md.
 */
// Chat is a lazy room (scripts/check-dist.ts): this file holds the action metadata and thin lazy
// doors; every screen loads on first use.
import { type ComponentType, lazy, Suspense } from "react"
import { chatActionList } from "./actions"
import { callBeganHere, captureChatScope } from "./status"
import type { AskContentProps } from "./ui/AskContent"
import type { ChatRoomProps } from "./ui/ChatRoom"
import type { PlusAskFieldProps } from "./ui/PlusAskField"

/** Every Chat action, for the catalogue (src/app/catalog.ts). */
export const chatActions = chatActionList

/**
 * Plan and Shopping: the receipt just opened from Chat, as the first row of the list:
 * `{strip ? <ReceiptStrip key={strip.id} {...strip} /> : null}` (design-system ReceiptStrip).
 */
export { useReceiptStrip } from "./receipt-strip"
export { useChatStore } from "./ui/use-chat"
export type { AskContentProps, PlusAskFieldProps }

/**
 * The shell's `open_ask { draft }`: the words go into the Ask draft in place of what was typed,
 * ready to send and never sent by themselves (native askBuna(draft:)).
 */
export async function seedAskDraft(text: string): Promise<void> {
	// Asked for in this scope: if Chat moves on before the draft loads, the words go with the old one.
	const stillHere = captureChatScope()
	const { sharedChatDraft } = await import("./draft")
	if (stillHere()) sharedChatDraft().set(text)
}

/**
 * The shell's ChatScope slot, rendered once inside the session gate: Chat's turns, draft, New chat
 * cut and an opened receipt belong to the signed-in person in their current household, and a
 * sign-out, another person or a household switch drops them. Eager and small, from status.ts (the
 * one file besides the interface and action metadata a lazy room may load up front).
 */
export { ChatScopeKeeper as ChatScope } from "./status"

/**
 * Voice's hand-back (`BindOptions.onHandBack`, passed by src/app/slots.ts): words a call heard but no
 * request carried go into the Ask draft. The draft loads with Chat, not with this file.
 */
export function handBackToDraft(words: string): void {
	// Words from a call begun with someone else or in another household stay with that call; and if
	// Chat moves on before the draft loads, the words go with the old scope.
	if (!callBeganHere()) return
	const stillHere = captureChatScope()
	void import("./draft").then((m) => {
		if (stillHere()) m.handBack(m.sharedChatDraft(), words)
	})
}

function door<P extends object>(load: () => Promise<{ default: ComponentType<P> }>) {
	const Lazy = lazy(load)
	return function Door(props: P) {
		return (
			<Suspense fallback={null}>
				<Lazy {...props} />
			</Suspense>
		)
	}
}

/** The shell's AskContent slot: Chat in the desktop panel or the phone sheet. */
export const AskContent = door<AskContentProps>(() => import("./ui/AskContent"))

/** The shell's PlusAskField slot: the "+" sheet's field on the shared draft. */
export const PlusAskField = door<PlusAskFieldProps>(() => import("./ui/PlusAskField"))

/** The /chat room's body and its header controls (New chat, History). */
export const ChatRoom = door<ChatRoomProps>(() =>
	import("./ui/ChatRoom").then((m) => ({ default: m.ChatRoom })),
)
export const ChatRoomActions = door<Pick<ChatRoomProps, "frame" | "onSession">>(() =>
	import("./ui/ChatRoom").then((m) => ({ default: m.ChatRoomActions })),
)
