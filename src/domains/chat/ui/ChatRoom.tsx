// The Chat room (/chat, /chat?session=<id>): today's thread, or a past sitting read-only. Its header
// controls are New chat and History; the route places them in the shell's frame.
import { useState } from "react"
import { useRunner } from "@/actions"
import { IconButton } from "@/design-system/components/IconButton"
import { ChatSurface } from "./ChatSurface"
import { HistoryDialog, PastSession } from "./History"

export interface ChatRoomProps {
	/** A past sitting to read (`?session=`), or today's room. */
	session?: string
	/** The phone frame scrolls the page; the desktop frame's main column scrolls the thread. */
	frame: "mobile" | "desktop"
	/** Opens a sitting, or today's room with undefined (writes `?session=`). */
	onSession(session: string | undefined): void
}

export function ChatRoom({ session, frame, onSession }: ChatRoomProps) {
	// The desktop room reads as a column, like native's iPad and Mac rooms.
	const column = frame === "desktop" ? "mx-auto w-full max-w-3xl" : undefined
	if (session)
		return (
			<PastSession sessionId={session} onBack={() => onSession(undefined)} className={column} />
		)
	return (
		<ChatSurface frame="room" scroll={frame === "mobile" ? "page" : "self"} className={column} />
	)
}

export function ChatRoomActions({ frame, onSession }: Pick<ChatRoomProps, "frame" | "onSession">) {
	const runner = useRunner()
	const [history, setHistory] = useState(false)
	const face =
		frame === "desktop"
			? ({ register: "chrome", size: "desktop" } as const)
			: ({ register: "round", size: "touch" } as const)
	return (
		<>
			<IconButton
				icon="compose"
				aria-label="New chat"
				{...face}
				onClick={() => {
					onSession(undefined)
					void runner.run("new_chat", {}, { source: "pointer" })
				}}
			/>
			<IconButton icon="history" aria-label="History" {...face} onClick={() => setHistory(true)} />
			<HistoryDialog
				open={history}
				onOpenChange={setHistory}
				onPick={(id) => {
					setHistory(false)
					onSession(id)
				}}
			/>
		</>
	)
}
