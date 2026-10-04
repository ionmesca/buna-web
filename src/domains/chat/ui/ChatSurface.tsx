// One Chat surface, the same in the room, the desktop Ask panel and the phone Ask sheet: the gate
// when Ask can't take a message, the empty room or the thread, and the composer. A link opened from
// the sheet closes it first. While mounted it tells screen context the room is open, so an agent
// knows Chat is on screen (the shell's own flag stands success toasts down).
import type { ReactNode } from "react"
import { useScreenContext } from "@/context"
import { cn } from "@/design-system/cn"
import { EmptyState } from "@/design-system/components/EmptyState"
import { Button } from "@/design-system/primitives/button"
import { gateOf, useChatStatus } from "../data"
import { ChatLinkScope } from "./ChatLink"
import { Composer } from "./Composer"
import { EmptyRoom, Gate, useRunsThisBuna } from "./Empty"
import { Thread } from "./Thread"
import { useChatActs, useChatThread } from "./use-chat"

export type ChatFrame = "room" | "panel" | "sheet"

export function ChatSurface({
	frame,
	onClose,
	className,
	scroll = "self",
}: {
	frame: ChatFrame
	onClose?: () => void
	className?: string
	/** "page" for the phone room: the page scrolls and the composer stays above the tab bar. */
	scroll?: "self" | "page"
}) {
	const status = useChatStatus()
	const owner = useRunsThisBuna()
	const thread = useChatThread()
	const acts = useChatActs(thread.store)
	const gate = status.status === "ready" ? gateOf(status.data) : "open"
	useScreenContext("chat", "ui", { open: true, frame, gate, rows: thread.rows.length })
	let body: ReactNode
	if (gate !== "open") body = <Gate gate={gate} owner={owner} />
	else if (thread.error)
		body = (
			<EmptyState
				icon="unreachable"
				title="Couldn't load the chat"
				message={thread.error.message}
				className="pt-16"
				action={<Button onClick={thread.error.retry}>Try again</Button>}
			/>
		)
	else if (!thread.loading && thread.rows.length === 0) body = <EmptyRoom onAsk={acts.send} />
	const scrolls = !(gate === "open" && !thread.error && (thread.loading || thread.rows.length > 0))
	const sheet = frame === "sheet"
	if (!scrolls) body = <Thread rows={thread.rows} acts={acts} scroll={scroll} inset={!sheet} />
	return (
		<ChatLinkScope onBeforeOpen={frame === "sheet" ? onClose : undefined}>
			<div className={cn("flex min-h-0 flex-1 flex-col", className)}>
				{/* The thread scrolls itself (it follows the reply); the other bodies scroll here. */}
				<div
					className={cn(
						"flex min-h-0 flex-1 flex-col",
						scrolls && scroll === "self" && "overflow-y-auto",
					)}
				>
					{body}
				</div>
				{gate === "open" ? (
					<div
						className={cn(
							"shrink-0 pt-xs",
							sheet ? "pb-xs" : "px-md pb-md",
							scroll === "page" &&
								"sticky bottom-[calc(var(--chrome-height)+var(--chrome-bottom-inset)+env(safe-area-inset-bottom))] bg-linear-to-t from-background from-70% to-transparent",
						)}
					>
						<Composer
							streaming={thread.streaming}
							onSend={acts.send}
							onStop={acts.stop}
							autoFocus={frame !== "sheet"}
						/>
					</div>
				) : null}
			</div>
		</ChatLinkScope>
	)
}
