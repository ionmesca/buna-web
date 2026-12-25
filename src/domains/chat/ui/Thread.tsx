// The thread: rows in order, a wider gap where the speaker changes, and the scroll that follows the
// reply only while the reader is already at the bottom (within 80 px, motion.md §4.9), so reading
// back is never yanked. A finished reply is announced once to screen readers ("Buna, …").
import "./chat.css"
import { type ReactNode, type UIEvent, useEffect, useLayoutEffect, useRef, useState } from "react"
import { cn } from "@/design-system/cn"
import { plainText } from "../markdown"
import type { ChatRow } from "../rows"
import { ReceiptGroup } from "./Receipts"
import { Results } from "./Results"
import { Divider, Failed, FreshStart, MemoryMarker, Reply, UserBubble, Working } from "./Rows"
import type { ChatActs } from "./use-chat"

const FOLLOW_WITHIN = 80

function rowView(row: ChatRow, acts: ChatActs, readOnly: boolean): ReactNode {
	switch (row.kind) {
		case "user":
			return <UserBubble row={row} />
		case "reply":
			return <Reply row={row} />
		case "working":
			return <Working row={row} />
		case "failed":
			return readOnly ? null : <Failed row={row} onRetry={acts.retry} />
		case "results":
			return <Results results={row.results} onAccept={readOnly ? undefined : acts.accept} />
		case "changes":
			return (
				<ReceiptGroup
					group={row.group}
					undone={row.undone}
					undoing={row.undoing}
					onUndo={readOnly ? undefined : acts.undo}
				/>
			)
		case "divider":
			return <Divider />
		case "memory-marker":
			return <MemoryMarker />
		default:
			return <FreshStart />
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
		const done = replies.filter((r) => !r.streaming && r.text)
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

/**
 * Follows the end of the thread while the reader is there (within 80 px), and holds it when the
 * scroller shrinks or the page lengthens under a taller composer stack (a call's pill arriving).
 * The phone room scrolls the page itself; the panel, the sheet and the desktop room scroll here.
 */
function useFollowEnd(rows: ChatRow[], scroll: "self" | "page") {
	const scroller = useRef<HTMLDivElement>(null)
	const pinned = useRef(true)
	/** The scroller's height when the observer last answered a resize. */
	const seenHeight = useRef(0)
	const target = (): HTMLElement | null =>
		scroll === "page" ? (document.scrollingElement as HTMLElement | null) : scroller.current
	useEffect(() => {
		if (scroll !== "page") return
		const onScroll = () => {
			const el = document.scrollingElement
			if (el) pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight <= FOLLOW_WITHIN
		}
		window.addEventListener("scroll", onScroll, { passive: true })
		return () => window.removeEventListener("scroll", onScroll)
	}, [scroll])
	// biome-ignore lint/correctness/useExhaustiveDependencies: follow the rows as they change
	useLayoutEffect(() => {
		const el = target()
		if (el && pinned.current && rows.length > 0) el.scrollTop = el.scrollHeight
	}, [rows])
	// A resize comes without a scroll of its own: hold the end for a reader who was there.
	// biome-ignore lint/correctness/useExhaustiveDependencies: target() reads the same scroll mode
	useEffect(() => {
		const watched = scroll === "page" ? document.body : scroller.current
		if (!watched || typeof ResizeObserver === "undefined") return
		seenHeight.current = scroller.current?.clientHeight ?? 0
		const observer = new ResizeObserver(() => {
			const el = target()
			if (el && pinned.current) el.scrollTop = el.scrollHeight
			seenHeight.current = scroller.current?.clientHeight ?? 0
		})
		observer.observe(watched)
		return () => observer.disconnect()
	}, [scroll])
	const onScroll = (event: UIEvent<HTMLDivElement>) => {
		if (scroll === "page") return
		const el = event.currentTarget
		// Chrome reports a scroll when the scroller shrinks, before the observer runs: that is the
		// stack growing, not the reader leaving the end, so the observer answers it.
		if (seenHeight.current !== 0 && el.clientHeight !== seenHeight.current) return
		pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight <= FOLLOW_WITHIN
	}
	return { scroller, onScroll }
}

export function Thread({
	rows,
	acts,
	className,
	header,
	readOnly = false,
	scroll = "self",
	inset = true,
}: {
	rows: ChatRow[]
	acts: ChatActs
	className?: string
	/** A past sitting from History: no Undo, no Use, no retries. */
	readOnly?: boolean
	/** "page" when the document scrolls (the phone room), else the thread is its own scroller. */
	scroll?: "self" | "page"
	/** Side padding; false inside a sheet, whose body already has it. */
	inset?: boolean
	/** Above the rows, scrolling with them (the room's title on a phone). */
	header?: ReactNode
}) {
	const { scroller, onScroll } = useFollowEnd(rows, scroll)
	const announcement = useAnnouncement(rows)
	return (
		<div
			ref={scroller}
			onScroll={onScroll}
			className={cn(
				scroll === "self" && "min-h-0 flex-1 overflow-y-auto overscroll-contain",
				className,
			)}
		>
			{header}
			<ol
				aria-label="Conversation"
				className={cn("flex flex-col pt-md pb-lg", inset && "px-xl desktop:px-lg")}
			>
				{rows.map((row) => (
					<li
						key={row.key}
						className={cn("gap" in row && row.gap ? "pt-xl" : "pt-sm", "first:pt-0")}
					>
						{rowView(row, acts, readOnly)}
					</li>
				))}
			</ol>
			<p aria-live="polite" className="sr-only">
				{announcement}
			</p>
		</div>
	)
}
