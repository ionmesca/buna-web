// History (native ChatHistoryView): finished sittings, newest first, by what was asked first; one
// opens read-only at /chat?session=<id>, with "Back to today". A past sitting shows its receipts
// without Undo or Use: those belong to the live room.
import { useMemo } from "react"
import { useBackend } from "@/backend"
import { EmptyState } from "@/design-system/components/EmptyState"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/design-system/primitives/dialog"
import { type SessionSummary, useChatPage, useSession, useSessions } from "../data"
import { threadRows } from "../rows"
import { askedFirst, isOver } from "../sitting"
import { Thread } from "./Thread"
import type { ChatActs } from "./use-chat"

const NONE = new Set<string>()
/** The backend's title for a sitting that changed nothing. */
const TALK_ONLY = "Just talk"
const DAY = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short" })

export function HistoryDialog({
	open,
	onOpenChange,
	onPick,
}: {
	open: boolean
	onOpenChange(open: boolean): void
	onPick(sessionId: string): void
}) {
	const sessions = useSessions()
	const { clock } = useBackend()
	const page = useChatPage()
	// Chat no longer shows one that has ended by itself, though the next has not begun.
	const isPast = (session: SessionSummary) =>
		!session.open || (page.status === "ready" && isOver(page.data, clock.now()))
	const asked = askedFirst(page.status === "ready" ? page.data.messages : [])
	// A backend from before it said so leaves it to the messages that are here.
	const nameOf = ({ id, firstAsked }: Pick<SessionSummary, "id" | "firstAsked">) =>
		firstAsked?.trim() || asked.get(id)
	const past = sessions.status === "ready" ? sessions.data.filter(isPast) : []
	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent size="wide">
				<DialogHeader>
					<DialogTitle>History</DialogTitle>
				</DialogHeader>
				{sessions.status === "error" ? (
					<EmptyState
						art="toast"
						title="Couldn't load your chats"
						message={sessions.error.message}
						action={<Button onClick={sessions.retry}>Retry</Button>}
						className="pt-6 pb-xl"
					/>
				) : sessions.status === "ready" && past.length === 0 ? (
					<EmptyState
						art="fortuneCookie"
						title="No past chats yet"
						message="Finished chats land here."
						className="pt-6 pb-xl"
					/>
				) : (
					<ul className="flex flex-col">
						{past.map(({ id, title, lastMessageAt, startedAt, firstAsked }) => (
							<li key={id}>
								<button
									type="button"
									onClick={() => onPick(id)}
									className="press-row flex min-h-(--touch-target) w-full items-center gap-md rounded-row px-sm py-sm text-left"
								>
									<Icon name="conversation" size="md" className="shrink-0 text-label-secondary" />
									<span className="flex min-w-0 flex-1 flex-col">
										<span className="truncate text-row-title text-label-primary">
											{nameOf({ id, firstAsked }) ?? title}
										</span>
										<span className="truncate text-subtitle text-label-secondary">
											{DAY.format(lastMessageAt || startedAt)}
											{nameOf({ id, firstAsked }) && title !== TALK_ONLY ? ` · ${title}` : null}
										</span>
									</span>
								</button>
							</li>
						))}
					</ul>
				)}
			</DialogContent>
		</Dialog>
	)
}

const READ_ONLY: ChatActs = {
	send: async () => false,
	stop: () => {},
	undo: () => {},
	accept: async () => false,
	retry: () => {},
	newChat: () => {},
}

export function PastSession({
	sessionId,
	onBack,
	column,
}: {
	sessionId: string
	onBack(): void
	column?: string | undefined
}) {
	const detail = useSession(sessionId)
	const data = detail.status === "ready" ? detail.data : null
	const rows = useMemo(
		() =>
			data
				? threadRows({
						page: {
							messages: data.messages,
							sessionContext: {
								currentSessionId: null,
								sessionExpiresAt: null,
							},
						},
						live: [],
						undone: NONE,
						undoing: NONE,
						now: 0,
						past: true,
					})
				: [],
		[data],
	)
	const back = (
		<Button variant="ordinary" size="sm" onClick={onBack}>
			Back to today
		</Button>
	)
	if (detail.status === "loading") return null
	if (!data)
		return (
			<EmptyState art="toast" title="Couldn't open this chat" action={back} className="pt-16" />
		)
	return (
		<div className="flex min-h-0 flex-1 flex-col">
			<Thread rows={rows} acts={READ_ONLY} readOnly column={column} />
			<div className="flex shrink-0 justify-center px-md pt-xs pb-md">{back}</div>
		</div>
	)
}
