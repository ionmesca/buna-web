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
import { type ReceiptRoom, type ReceiptStripState, useReceiptStrip } from "./status"
import type { AskContentProps } from "./ui/AskContent"
import type { ChatRoomProps } from "./ui/ChatRoom"
import type { PlusAskFieldProps } from "./ui/PlusAskField"

/** Every Chat action, for the catalogue (src/app/catalog.ts). */
export const chatActions = chatActionList

export type { AskContentProps, ChatRoomProps, PlusAskFieldProps, ReceiptRoom, ReceiptStripState }

/**
 * Plan and Shopping: the receipt just opened from Chat, as the first row of the list:
 * `{strip ? <ReceiptStrip key={strip.id} {...strip} /> : null}` (design-system ReceiptStrip).
 */
export { useReceiptStrip }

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
