// The thread: rows in order, the air between them (the next piece of a reply, the same speaker again,
// a change of speaker), the scroll that follows the end (follow.ts) and the way back to it. A finished
// reply is announced once to screen readers ("Buna, …").
import "./chat.css"
import { type MouseEvent, type ReactNode, useEffect, useMemo, useRef, useState } from "react"
import { cn } from "@/design-system/cn"
import { IconButton } from "@/design-system/components/IconButton"
import { ScrollBar } from "@/design-system/components/ScrollBar"
import { plainText } from "../markdown"
import type { Above, ChatRow } from "../rows"
import { useFollowEnd } from "./follow"
import { ThreadMotionProvider } from "./motion"
import { ReceiptGroup } from "./Receipts"
import { Results } from "./Results"
import { Failed, Reply, UserBubble, Working } from "./Rows"
import type { ChatActs } from "./use-chat"

function rowView(row: ChatRow, acts: ChatActs, readOnly: boolean, spent: boolean): ReactNode {
	switch (row.kind) {
		case "user":
			return <UserBubble row={row} />
		case "reply":
			return <Reply row={row} />
		case "working":
			return <Working row={row} />
		case "failed":
			return readOnly ? null : <Failed row={row} onRetry={spent ? undefined : acts.retry} />
		case "results":
			return <Results results={row.results} onAccept={readOnly ? undefined : acts.accept} />
		default:
			return (
				<ReceiptGroup
					group={row.group}
					undone={row.undone}
					undoing={row.undoing}
					onUndo={readOnly ? undefined : acts.undo}
				/>
			)
	}
}

/**
 * Each new reply, read once when it is complete ("Buna, …"): one that streamed here, and one that
 * lands already finished (a queued turn's answer). Replies present at the first load are history.
 */
function useAnnouncement(rows: ChatRow[]): string {
	const [said, setSaid] = useState("")
	const heard = useRef<Set<string> | null>(null)
	useEffect(() => {
		const replies = rows.filter((r) => r.kind === "reply")
		const done = replies.filter((r) => !r.streaming && !r.draft && r.text)
		if (heard.current === null) {
			if (rows.length > 0) heard.current = new Set(done.map((r) => r.key))
			return
		}
		const known = heard.current
		const fresh = done.filter((r) => !known.has(r.key))
		for (const reply of fresh) known.add(reply.key)
		// Replies that land together are read together, in order, so none is skipped.
		const lines = fresh.flatMap((r) => (r.kind === "reply" ? [`Buna, ${plainText(r.text)}`] : []))
		if (lines.length > 0) setSaid(lines.join(" "))
	}, [rows])
	return said
}

const OVER_TOAST =
	"[html:has([data-slot=toast])_&]:-translate-y-[calc(var(--chrome-stack-gap)+--spacing(12))] motion-reduce:transition-opacity"

/** The way back to the newest message, over the end of the thread while the reader is well above it. */
function ToNewest({
	show,
	page,
	onPress,
}: {
	show: boolean
	page: boolean
	onPress(event: MouseEvent<HTMLButtonElement>): void
}) {
	return (
		<div
			className={cn(
				"pointer-events-none sticky z-10 flex h-0 items-end justify-center",
				page ? "bottom-[calc(var(--chat-composer-clear,0px)+var(--spacing-sm))]" : "bottom-sm",
			)}
		>
			<IconButton
				icon="chevronDown"
				aria-label="Newest message"
				register="chrome"
				inert={!show}
				onClick={onPress}
				className={cn(
					"material-chrome text-label-primary shadow-[var(--shadow-detached),var(--shadow-hairline),var(--shadow-top-light)]",
					"transition-[opacity,scale,translate] duration-(--dur-snappy-press) ease-snappy",
					show ? "pointer-events-auto" : "translate-y-(--rise-sm) opacity-0",
					// On a phone a toast rests on the composer too: the button makes room above it.
					page && show && OVER_TOAST,
				)}
			/>
		</div>
	)
}

const AIR: Record<Above, string> = { part: "pt-sm", row: "pt-lg", turn: "pt-xxl" }

export function Thread({
	rows,
	acts,
	column,
	readOnly = false,
	spent = false,
	scroll = "self",
	arriving = false,
}: {
	rows: ChatRow[]
	acts: ChatActs
	/** The measure of what is read, where the page around it is wider: the page's edge keeps the scroll bar. */
	column?: string | undefined
	/** A past sitting from History: no Undo, no Use, no retries. */
	readOnly?: boolean
	/** The month's messages are used up: nothing can be sent again. */
	spent?: boolean
	/** "page" when the document scrolls (the phone room), else the thread is its own scroller. */
	scroll?: "self" | "page"
	/** The room was empty and its first message has just been sent: that one makes its entrance. */
	arriving?: boolean
}) {
	const { scroller, content, onScroll, away, toEnd, letGo, grew, started } = useFollowEnd(
		rows,
		scroll,
		arriving,
	)
	const announcement = useAnnouncement(rows)
	const toNewest = (event: MouseEvent<HTMLButtonElement>) => {
		toEnd()
		// The button goes as it is used; its focus goes on to the message it leads to.
		if (event.currentTarget !== document.activeElement) return
		const newest = content.current?.lastElementChild as HTMLElement | null
		newest?.focus({ preventScroll: true })
	}
	const motion = useMemo(() => ({ started, letGo, grew }), [started, letGo, grew])
	return (
		<ThreadMotionProvider value={motion}>
			<div
				ref={scroller}
				onScroll={onScroll}
				className={cn(
					// `relative` keeps the rows' hidden words inside it, so they never lengthen the page.
					scroll === "self" && "relative min-h-0 flex-1 overflow-y-auto overscroll-contain",
				)}
			>
				<ol
					ref={content}
					aria-label="Conversation"
					className={cn("flex flex-col px-xl pt-md pb-lg desktop:px-lg", column)}
				>
					{rows.map((row) => (
						<li
							key={row.key}
							tabIndex={-1}
							className={cn(AIR[row.above], "outline-hidden first:pt-0")}
						>
							{rowView(row, acts, readOnly, spent)}
						</li>
					))}
				</ol>
				<ToNewest show={away} page={scroll === "page"} onPress={toNewest} />
				<p aria-live="polite" className="sr-only">
					{announcement}
				</p>
			</div>
			{scroll === "self" ? <ScrollBar along="column" /> : null}
		</ThreadMotionProvider>
	)
}
