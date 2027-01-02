// The Chat room (/chat, /chat?session=<id>): today's thread, or a past sitting read-only. Its header
// controls are New chat and History; the route places them in the shell's frame.
import { useState } from "react"
import { useRunner } from "@/actions"
import { IconButton } from "@/design-system/components/IconButton"
import { ChatSurface } from "./ChatSurface"
import { HistoryDialog, PastSession } from "./History"
import { useChatThread } from "./use-chat"

export interface ChatRoomProps {
	/** A past sitting to read (`?session=`), or today's room. */
	session?: string
	/** The phone frame scrolls the page; the desktop frame's main column scrolls the thread. */
	frame: "mobile" | "desktop"
	/** Opens a sitting, or today's room with undefined (writes `?session=`). */
	onSession(session: string | undefined): void
}

export function ChatRoom({ session, frame, onSession }: ChatRoomProps) {
	// The desktop room reads as a column, like native's iPad and Mac rooms. The whole page scrolls it.
	const column = frame === "desktop" ? "mx-auto w-full max-w-3xl" : undefined
	if (session)
		return <PastSession sessionId={session} onBack={() => onSession(undefined)} column={column} />
	return <ChatSurface frame="room" scroll={frame === "mobile" ? "page" : "self"} column={column} />
}

type Face = { register: "chrome"; size: "desktop" } | { register: "round"; size: "touch" }

function goOn(from: HTMLElement) {
	const field = document.querySelector<HTMLElement>('textarea[aria-label="Ask Buna"]')
	const beside = from.nextElementSibling as HTMLElement | null
	;(field?.checkVisibility() ? field : beside)?.focus({ preventScroll: true })
}

/** Only where there is something to leave. */
function NewChat({ session, onSession, face }: Omit<ChatRoomProps, "frame"> & { face: Face }) {
	const runner = useRunner()
	const { rows } = useChatThread()
	if (!session && rows.length === 0) return null
	return (
		<IconButton
			icon="compose"
			aria-label="New chat"
			{...face}
			onClick={(event) => {
				// It goes with the talk: what was pressed by key goes on in the field, or beside it on a phone.
				if (event.detail === 0 || face.size === "desktop") goOn(event.currentTarget)
				onSession(undefined)
				void runner.run("new_chat", {}, { source: "pointer" })
			}}
		/>
	)
}

export function ChatRoomActions({ frame, session, onSession }: ChatRoomProps) {
	const [history, setHistory] = useState(false)
	const face: Face =
		frame === "desktop"
			? { register: "chrome", size: "desktop" }
			: { register: "round", size: "touch" }
	return (
		<>
			<NewChat session={session} onSession={onSession} face={face} />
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
