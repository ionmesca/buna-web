// History (native ChatHistoryView): finished sittings, newest first, named by what they did; one
// opens read-only at /chat?session=<id>, with "Back to today". A past sitting shows its receipts
// without Undo or Use: those belong to the live room.
import { useMemo } from "react"
import { useBackend } from "@/backend"
import { cn } from "@/design-system/cn"
import { EmptyState } from "@/design-system/components/EmptyState"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/design-system/primitives/dialog"
import { useSession, useSessions } from "../data"
import { threadRows } from "../rows"
import { Thread } from "./Thread"
import type { ChatActs } from "./use-chat"

const NONE = new Set<string>()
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
	const past = sessions.status === "ready" ? sessions.data.filter((s) => !s.open) : []
	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent>
				<DialogHeader>
					<DialogTitle>History</DialogTitle>
				</DialogHeader>
				{sessions.status === "ready" && past.length === 0 ? (
					<EmptyState
						icon="history"
						title="No past chats yet"
						message="Finished chats land here, named by what they did."
						className="pt-6 pb-xl"
					/>
				) : (
					<ul className="flex max-h-[60dvh] flex-col overflow-y-auto">
						{past.map((session) => (
							<li key={session.id}>
								<button
									type="button"
									onClick={() => onPick(session.id)}
									className="flex min-h-(--touch-target) w-full cursor-pointer items-center gap-md rounded-row px-sm py-sm text-left hover:bg-fill-hover"
								>
									<Icon name="conversation" size="md" className="shrink-0 text-label-secondary" />
									<span className="flex min-w-0 flex-1 flex-col">
										<span className="truncate text-row-title text-label-primary">
											{session.title}
										</span>
										<span className="text-subtitle text-label-secondary">
											{DAY.format(session.lastMessageAt || session.startedAt)}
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
	accept: async () => {},
	retry: () => {},
	newChat: () => {},
}

export function PastSession({
	sessionId,
	onBack,
	className,
}: {
	sessionId: string
	onBack(): void
	className?: string
}) {
	const detail = useSession(sessionId)
	const { clock } = useBackend()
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
								replay: { carryoverMessages: 0 },
							},
						},
						live: [],
						undone: NONE,
						undoing: NONE,
						now: clock.now(),
					})
				: [],
		[data, clock],
	)
	const back = (
		<Button variant="ordinary" size="sm" onClick={onBack}>
			Back to today
		</Button>
	)
	if (detail.status === "loading") return null
	if (!data)
		return (
			<EmptyState icon="history" title="Couldn't open this chat" action={back} className="pt-16" />
		)
	return (
		<div className={cn("flex min-h-0 flex-1 flex-col", className)}>
			<Thread rows={rows} acts={READ_ONLY} readOnly />
			<div className="flex shrink-0 justify-center px-md pt-xs pb-md">{back}</div>
		</div>
	)
}
