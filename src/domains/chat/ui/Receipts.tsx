// One run's receipts with its one Undo (native AgentResultCard + AgentChangeGroup; contract
// agent-result-card.md). Primary changes are cards with a leading tile; list syncs and pantry skips
// share one quiet block, a line between them; memory is a plain row. A receipt opens its place only
// when tapped. Undo becomes "Undoing" then "Undone" in place, and its cards change with it.
import { Fragment, type ReactNode } from "react"
import { cn } from "@/design-system/cn"
import { Thumb } from "@/design-system/components/Thumb"
import { Icon } from "@/design-system/icons/Icon"
import { type OpenedReceipt, openReceipt, type ReceiptRoom } from "../receipt-strip"
import { chipSummary, type Receipt, receiptOf } from "../receipts"
import type { ChangeGroup, ChatChange } from "../rules"
import { useOpenInApp } from "./ChatLink"
import { Swap, useEntrance } from "./motion"
import { StatusMark, Words } from "./ReceiptWords"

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
	press,
	children,
}: {
	to: string | undefined
	/** Handed to the room it opens, which shows it as its ReceiptStrip. */
	strip?: OpenedReceipt
	className: string
	/** How it answers a finger when it opens something: a card scales, a row dims. */
	press: string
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
			className={cn(className, press)}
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
			press="press-scale hover-wash"
			className={cn(
				"card-surface flex w-full items-center gap-row-gap rounded-row p-1.5 pe-2.5",
				useEntrance(),
			)}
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

/** A list sync, a pantry skip, something remembered: what followed, said quietly. */
function QuietRow({
	change,
	runId,
	undone,
	className,
}: {
	change: ChatChange
	runId: string
	undone: boolean
	className: string
}) {
	const gone = undone || change.undone
	const receipt = receiptOf(change, gone)
	const to = placeOf(change, receipt)
	return (
		<Tappable
			to={to}
			strip={to ? stripFor(change, runId, gone, to) : undefined}
			press="press-row"
			className={cn("flex w-full items-start gap-sm py-sm text-subtitle", className)}
		>
			<span className="flex h-[1lh] shrink-0 items-center text-label-secondary">
				<Icon name={receipt.glyph} />
			</span>
			<Words receipt={receipt} quiet />
			<StatusMark receipt={receipt} quiet />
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
	const enter = useEntrance()
	const label = undone ? "Undone" : undoing ? "Undoing" : group.undoLabel
	// The run the strip may undo: none for an undo receipt, or a past sitting's read-only card.
	const runId = group.showsUndo && onUndo ? group.runId : ""
	return (
		// At most the Ask panel's width (the prototype): in the wide desktop room a card stretched to
		// the column puts its mark and its undo far from its title. Narrower frames never reach it.
		<div className="flex max-w-(--ask-panel-width) flex-col gap-sm">
			{group.primary.map((change) => (
				<PrimaryCard key={change.id} change={change} runId={runId} undone={undone} />
			))}
			{group.detail.length > 0 ? (
				<div className={cn("overflow-hidden rounded-row bg-surface", enter)}>
					{group.detail.map((change, index) => (
						<Fragment key={change.id}>
							{index > 0 ? <div aria-hidden className="mx-md h-(--hairline) bg-divider" /> : null}
							<QuietRow change={change} runId={runId} undone={undone} className="px-md" />
						</Fragment>
					))}
				</div>
			) : null}
			{group.background.map((change) => (
				<QuietRow
					key={change.id}
					change={change}
					runId={runId}
					undone={undone}
					className={cn("px-xs", enter)}
				/>
			))}
			{group.showsUndo && onUndo ? (
				<button
					type="button"
					disabled={undone || undoing}
					aria-live="polite"
					onClick={() => onUndo(group.runId)}
					// As low as its words, so it stays with its cards; the target is a finger's.
					className={cn(
						"press-row relative flex items-center gap-sm self-start rounded-chip px-xs py-xs text-subtitle-strong transition-[opacity,color]",
						"after:absolute after:-inset-x-sm after:-top-sm after:-bottom-md hover:bg-none",
						undone || undoing ? "text-label-secondary" : "text-label-primary",
						enter,
					)}
				>
					<Icon name="undo" />
					<Swap state={label} className={cn((undone || undoing) && "font-normal")}>
						{label}
					</Swap>
				</button>
			) : null}
		</div>
	)
}
