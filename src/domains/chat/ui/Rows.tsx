// The thread's text rows (native AgentThreadView, ChatSessionBoundary): the person's bubble, Buna's
// flat reply with no speaker label (a screen reader hears "Buna, …"), the Thinking/Thoughts
// disclosure, the working line, a failed turn with Try again, and the three session cues.

import { cn } from "@/design-system/cn"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import type { ChatRow } from "../rows"
import { Markdown } from "./Markdown"
import { PhotoThumb } from "./PhotoThumb"

type RowOf<K extends ChatRow["kind"]> = Extract<ChatRow, { kind: K }>

const BUBBLE = cn(
	"max-w-[85%] whitespace-pre-wrap break-words rounded-[20px] bg-muted px-lg py-sm",
	"text-body text-label-primary shadow-hairline",
)

export function UserBubble({ row }: { row: RowOf<"user"> }) {
	if (row.photo)
		return (
			<div className="flex justify-end">
				{/* 8 px around a 12 px photo keeps its corner concentric with the bubble's 20 px. */}
				<div className={cn(BUBBLE, "flex flex-col gap-sm p-sm")}>
					<PhotoThumb photo={row.photo} />
					<p className="px-xs pb-xs">
						<span className="sr-only">You, </span>
						{row.text}
					</p>
				</div>
			</div>
		)
	return (
		<div className="flex justify-end">
			<p className={BUBBLE}>
				<span className="sr-only">You, </span>
				{row.text}
			</p>
		</div>
	)
}

function Thoughts({ reasoning, thinking }: { reasoning: string; thinking: boolean }) {
	return (
		<details className="group text-subtitle text-label-secondary">
			<summary
				className={cn(
					"inline-flex min-h-(--touch-target) cursor-pointer list-none items-center gap-xs rounded-chip",
					"[&::-webkit-details-marker]:hidden hover:text-label-primary",
				)}
			>
				<span className="underline decoration-divider underline-offset-4 group-open:decoration-current">
					{thinking ? "Thinking…" : "Thoughts"}
				</span>
			</summary>
			<p className="whitespace-pre-wrap border-l-(length:--hairline) border-divider ps-md pb-sm">
				{reasoning}
			</p>
		</details>
	)
}

export function Reply({ row }: { row: RowOf<"reply"> }) {
	const thinking = row.streaming && row.text === ""
	return (
		<div className="flex flex-col gap-xs text-body text-label-primary">
			{row.reasoning ? <Thoughts reasoning={row.reasoning} thinking={thinking} /> : null}
			{row.text ? (
				<Markdown
					text={row.text}
					lead={<span className="sr-only">Buna, </span>}
					trail={
						row.streaming ? (
							<span aria-hidden className="chat-caret ms-0.5 text-label-secondary">
								▍
							</span>
						) : null
					}
				/>
			) : null}
			{row.interrupted ? (
				<p className="text-subtitle text-label-secondary">Reply interrupted</p>
			) : null}
		</div>
	)
}

export function Working({ row }: { row: RowOf<"working"> }) {
	const label = row.queued ? "Waiting for the reply before it" : (row.label ?? "Working on it")
	return (
		<div className="flex min-h-(--touch-target) items-center gap-sm text-subtitle text-label-secondary">
			<span aria-hidden className="chat-dots inline-flex gap-1">
				<span />
				<span />
				<span />
			</span>
			<span>{label}</span>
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
		<div className="flex flex-col items-start gap-xs">
			<p className="flex items-start gap-sm text-subtitle text-label-secondary">
				<Icon name="warning" size="md" className="mt-0.5 shrink-0 text-attention-ink" />
				<span>{row.message}</span>
			</p>
			{row.retry ? (
				<Button
					variant="ordinary"
					size="sm"
					onClick={() => onRetry(row.retry ?? "", row.turnId, row.resend, row.photo)}
				>
					<Icon name="retry" size="sm" />
					Try again
				</Button>
			) : null}
		</div>
	)
}

export function Divider() {
	return (
		<div className="flex items-center gap-md py-sm text-subtitle-strong text-label-secondary">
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
			<p className="text-footnote font-semibold text-label-secondary">Buna remembers from here</p>
		</div>
	)
}

export function FreshStart() {
	return (
		<p className="px-lg py-md text-center text-subtitle text-label-secondary">
			This chat has gone quiet. The next message starts a new one.
		</p>
	)
}
