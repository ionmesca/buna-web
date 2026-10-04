// One run's receipts with its one Undo (native AgentResultCard + AgentChangeGroup; contract
// agent-result-card.md). Primary changes are cards with a leading tile; list syncs and pantry skips
// are quieter detail rows; memory is a plain row. A receipt opens its place only when tapped.
// Undo becomes "Undoing" then "Undone" in place (a 200 ms crossfade).
import type { ReactNode } from "react"
import { cn } from "@/design-system/cn"
import { Thumb } from "@/design-system/components/Thumb"
import { Icon } from "@/design-system/icons/Icon"
import { type OpenedReceipt, openReceipt, type ReceiptRoom } from "../receipt-strip"
import { chipSummary, type Receipt, receiptOf } from "../receipts"
import type { ChangeGroup, ChatChange } from "../rules"
import { useOpenInApp } from "./ChatLink"
import { ENTER } from "./motion"

/** Where a receipt opens (backend/links.ts paths), or nothing for memory and undo receipts. */
export function placeOf(change: ChatChange, receipt: Receipt): string | undefined {
	if (change.kind === "undo" || receipt.family === "memory") return undefined
	if (receipt.family === "slot" && change.slotId) {
		const meal = change.dishId ? `${change.slotId}:${change.dishId}` : change.slotId
		return `/plan?meal=${encodeURIComponent(meal)}`
	}
	if (receipt.family === "shopping" || receipt.family === "pantry") return "/shopping"
	if (receipt.family === "slot") return "/plan"
	return undefined
}

export function StatusMark({ receipt }: { receipt: Receipt }) {
	if (receipt.status === "applied")
		return (
			<span className="grid size-6 shrink-0 place-items-center rounded-full bg-status-success text-ink-on-solid">
				<Icon name="check" size="xs" label={receipt.statusLabel} />
			</span>
		)
	if (receipt.status === "attention")
		return (
			<Icon
				name="warning"
				size="md"
				label={receipt.statusLabel}
				className="shrink-0 text-attention-ink"
			/>
		)
	return (
		<Icon
			name="undo"
			size="md"
			label={receipt.statusLabel}
			className="shrink-0 text-label-secondary"
		/>
	)
}

function Words({ receipt }: { receipt: Receipt }) {
	return (
		<span className="flex min-w-0 flex-1 flex-col text-left">
			<span className="truncate text-row-title text-label-primary">{receipt.title}</span>
			{receipt.subtitle ? (
				<span className="truncate text-subtitle text-label-secondary">{receipt.subtitle}</span>
			) : null}
		</span>
	)
}

const roomOf = (to: string): ReceiptRoom | undefined =>
	to.startsWith("/plan") ? "plan" : to.startsWith("/shopping") ? "shopping" : undefined

/** What the room it opens shows as its strip (native ShellCoordinator.openAgentChange). */
function stripFor(change: ChatChange, runId: string, undone: boolean, to: string) {
	const room = roomOf(to)
	if (!room) return undefined
	const reversible = runId !== "" && !undone
	const strip: OpenedReceipt = {
		id: runId || change.id,
		summary: chipSummary(change, undone),
		runId: reversible ? runId : "",
		room,
	}
	return strip
}

/** A card or row that is a button only when it has somewhere to open. */
function Tappable({
	to,
	strip,
	className,
	children,
}: {
	to: string | undefined
	/** Handed to the room it opens, which shows it as its ReceiptStrip. */
	strip?: OpenedReceipt
	className: string
	children: ReactNode
}) {
	const open = useOpenInApp()
	if (!to) return <div className={className}>{children}</div>
	return (
		<button
			type="button"
			onClick={() => {
				if (strip) openReceipt(strip)
				open(to)
			}}
			className={cn(
				className,
				"cursor-pointer transition-[scale,opacity] duration-(--dur-press) ease-out active:scale-(--press-scale)",
			)}
		>
			{children}
		</button>
	)
}

function PrimaryCard({
	change,
	runId,
	undone,
}: {
	change: ChatChange
	runId: string
	undone: boolean
}) {
	const gone = undone || change.undone
	const receipt = receiptOf(change, gone)
	const to = placeOf(change, receipt)
	return (
		<Tappable
			to={to}
			strip={to ? stripFor(change, runId, gone, to) : undefined}
			className="flex w-full items-center gap-md rounded-card bg-card p-sm pe-md shadow-hairline"
		>
			{receipt.imageUrl ? (
				<Thumb src={receipt.imageUrl} alt="" size={44} radius="chip" dish={receipt.title} />
			) : (
				<span className="grid size-11 shrink-0 place-items-center rounded-chip bg-muted text-label-secondary shadow-hairline">
					<Icon name={receipt.glyph} size="md" />
				</span>
			)}
			<Words receipt={receipt} />
			<StatusMark receipt={receipt} />
		</Tappable>
	)
}

function QuietRow({
	change,
	runId,
	undone,
	tinted,
}: {
	change: ChatChange
	runId: string
	undone: boolean
	tinted: boolean
}) {
	const gone = undone || change.undone
	const receipt = receiptOf(change, gone)
	const to = placeOf(change, receipt)
	return (
		<Tappable
			to={to}
			strip={to ? stripFor(change, runId, gone, to) : undefined}
			className={cn(
				"flex w-full items-start gap-sm py-sm",
				tinted ? "rounded-card bg-muted px-md" : "px-xs",
			)}
		>
			<Icon name={receipt.glyph} size="md" className="mt-0.5 shrink-0 text-label-secondary" />
			<Words receipt={receipt} />
			<StatusMark receipt={receipt} />
		</Tappable>
	)
}

export interface ReceiptGroupProps {
	group: ChangeGroup
	undone: boolean
	undoing: boolean
	/** Absent for a past sitting: its receipts show no Undo. */
	onUndo?: (runId: string) => void
}

export function ReceiptGroup({ group, undone, undoing, onUndo }: ReceiptGroupProps) {
	const label = undone ? "Undone" : undoing ? "Undoing" : group.undoLabel
	// The run the strip may undo: none for an undo receipt, or a past sitting's read-only card.
	const runId = group.showsUndo && onUndo ? group.runId : ""
	return (
		// At most the Ask panel's width (the prototype): in the wide desktop room a card stretched to
		// the column puts its mark and its undo far from its title. Narrower frames never reach it.
		<div className={cn("flex max-w-(--ask-panel-width) flex-col gap-sm", ENTER)}>
			{group.primary.map((change) => (
				<PrimaryCard key={change.id} change={change} runId={runId} undone={undone} />
			))}
			{group.detail.map((change) => (
				<QuietRow key={change.id} change={change} runId={runId} undone={undone} tinted />
			))}
			{group.background.map((change) => (
				<QuietRow key={change.id} change={change} runId={runId} undone={undone} tinted={false} />
			))}
			{group.showsUndo && onUndo ? (
				<button
					type="button"
					disabled={undone || undoing}
					aria-live="polite"
					onClick={() => onUndo(group.runId)}
					className={cn(
						"flex min-h-(--touch-target) items-center gap-sm self-start rounded-capsule px-xs",
						"text-subtitle-strong transition-[color,opacity] duration-(--dur-color) ease-out",
						"enabled:cursor-pointer enabled:hover:bg-fill-hover enabled:active:opacity-(--press-opacity)",
						undone || undoing ? "text-label-secondary" : "text-label-primary",
					)}
				>
					<Icon name="undo" size="md" />
					<span key={label} className="animate-[chat-fade_var(--dur-color)_ease-out]">
						{label}
					</span>
				</button>
			) : null}
		</div>
	)
}
