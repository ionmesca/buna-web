// The thread's text rows (native AgentThreadView, ChatSessionBoundary): the person's bubble, Buna's
// flat reply with no speaker label (a screen reader hears "Buna, …"), its Thoughts, the working line,
// a failed turn with Retry, and the three session cues.

import { useState } from "react"
import { cn } from "@/design-system/cn"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import type { ChatRow } from "../rows"
import { Markdown } from "./Markdown"
import { Swap, useEntrance, useLetGo } from "./motion"
import { PhotoThumb } from "./PhotoThumb"
import { useWriting } from "./writing"

type RowOf<K extends ChatRow["kind"]> = Extract<ChatRow, { kind: K }>

/** Buna's prose, and what stands in for it: the phone's body, with more air on a wide page. */
const PROSE = "text-body text-label-primary desktop:leading-prose"

export function UserBubble({ row }: { row: RowOf<"user"> }) {
	const words = (
		<>
			<span className="sr-only">You, </span>
			{row.text}
		</>
	)
	return (
		<div className={cn("flex flex-col items-end gap-xs", useEntrance())}>
			<div
				className={cn(
					"whitespace-pre-wrap rounded-row bg-muted text-body text-label-primary shadow-hairline [overflow-wrap:anywhere]",
					// With a photo the words keep to its width, so the two read as one thing.
					row.photo ? "max-w-[min(84%,16rem)] p-xs" : "max-w-[84%] px-md py-sm",
				)}
			>
				{row.photo ? (
					<>
						<PhotoThumb photo={row.photo} />
						<p className="px-sm pt-sm pb-xs">{words}</p>
					</>
				) : (
					<p>{words}</p>
				)}
			</div>
			{row.queued ? (
				<p className="flex items-center gap-xs text-caption text-label-secondary">
					<Icon name="clock" />
					Queued
				</p>
			) : null}
		</div>
	)
}

function Dots({ small = false }: { small?: boolean }) {
	return (
		<span aria-hidden className={cn("chat-dots inline-flex", small ? "gap-0.5" : "gap-1")}>
			<span />
			<span />
			<span />
		</span>
	)
}

/** Closed until asked for. The words open under the line, which stays where it was pressed. */
function Thoughts({ reasoning, thinking }: { reasoning: string; thinking: boolean }) {
	const [open, setOpen] = useState(false)
	const letGo = useLetGo()
	return (
		<div className="text-label-secondary">
			<button
				type="button"
				aria-expanded={open}
				onClick={() => {
					letGo?.()
					setOpen(!open)
				}}
				// One line tall, so the first words take its place without a jump; the target is a finger's.
				className="press-row relative flex min-h-(--text-body--line-height) items-center gap-xs rounded-chip text-group-label hover:bg-none hover:text-label-primary after:absolute after:-inset-x-sm after:-inset-y-[11px]"
			>
				<Icon
					name="chevronRight"
					className={cn(
						"-ms-0.5 transition-[rotate] duration-(--dur-snappy-expand) ease-snappy motion-reduce:transition-none",
						open && "rotate-90",
					)}
				/>
				{thinking ? "Thinking…" : "Thoughts"}
				{thinking ? <Dots small /> : null}
			</button>
			<div
				className={cn(
					"grid transition-[grid-template-rows,opacity,visibility] duration-(--dur-snappy-expand) ease-snappy motion-reduce:transition-[opacity]",
					open ? "grid-rows-[1fr]" : "invisible grid-rows-[0fr] opacity-0",
				)}
			>
				<div className="overflow-hidden">
					<p className="max-w-(--measure-prose) whitespace-pre-wrap ps-lg pt-xs text-caption text-pretty">
						{reasoning}
					</p>
				</div>
			</div>
		</div>
	)
}

export function Reply({ row }: { row: RowOf<"reply"> }) {
	const thinking = row.streaming && row.text === ""
	const { shown, busy, live } = useWriting(row.text, row.streaming)
	return (
		<div className={cn("flex flex-col gap-sm", PROSE, useEntrance(true))}>
			{row.reasoning ? <Thoughts reasoning={row.reasoning} thinking={thinking} /> : null}
			{row.text ? (
				<Markdown
					text={shown}
					live={live}
					lead={<span className="sr-only">Buna, </span>}
					trail={
						busy ? (
							// No width of its own, so it never wraps a line that the finished reply would not.
							<span aria-hidden className="chat-caret inline-block w-0 whitespace-nowrap">
								▍
							</span>
						) : null
					}
				/>
			) : null}
			{row.interrupted ? (
				<p className="flex items-center gap-sm text-subtitle text-label-secondary">
					<Icon name="chatDots" className="shrink-0" />
					Reply interrupted
				</p>
			) : null}
		</div>
	)
}

/** One line of the reply to come, so the reply takes its place without a jump. */
export function Working({ row }: { row: RowOf<"working"> }) {
	return (
		<div className={cn("flex min-h-[1lh] items-center gap-sm", PROSE, useEntrance(true))}>
			<Dots />
			<Swap state={row.label ?? ""} className="text-subtitle text-label-secondary">
				{row.label ?? "Working on it"}
			</Swap>
		</div>
	)
}

export function Failed({
	row,
	onRetry,
}: {
	row: RowOf<"failed">
	onRetry(message: string, turnId?: string, resend?: boolean, photo?: boolean): void
}) {
	return (
		<div
			className={cn("flex items-start gap-sm text-subtitle text-label-secondary", useEntrance())}
		>
			<span className="flex h-[1lh] shrink-0 items-center">
				<Icon name="warning" />
			</span>
			<div className="flex min-w-0 flex-col items-start gap-sm">
				<p>{row.message}</p>
				{row.retry ? (
					<Button
						variant="ordinary"
						size="sm"
						onClick={() => onRetry(row.retry ?? "", row.turnId, row.resend, row.photo)}
					>
						<Icon name="retry" size="sm" />
						Retry
					</Button>
				) : null}
			</div>
		</div>
	)
}

export function Divider() {
	return (
		<div className="flex items-center gap-md py-xs text-group-label text-label-secondary">
			<span aria-hidden className="h-(--hairline) flex-1 bg-divider" />
			<span aria-hidden>New chat</span>
			<span className="sr-only">New chat starts here</span>
			<span aria-hidden className="h-(--hairline) flex-1 bg-divider" />
		</div>
	)
}

export function MemoryMarker() {
	return (
		<div className="flex flex-col items-center gap-sm py-xs">
			<span
				aria-hidden
				className="h-(--hairline) w-full bg-linear-to-r from-transparent via-divider to-transparent"
			/>
			<p className="text-group-label text-label-secondary">Buna remembers from here</p>
		</div>
	)
}

export function FreshStart() {
	return (
		<p className="px-lg py-md text-center text-subtitle text-label-secondary">
			The next message starts a new chat.
		</p>
	)
}
