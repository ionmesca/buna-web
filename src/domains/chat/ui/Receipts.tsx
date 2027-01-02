// One run's receipts with its one Undo (native AgentChangeGroup). Dishes on the plan are plates with their
// day (Planned.tsx), any other change is a card, and under them one line has what followed and the Undo.
// A receipt opens its place only when tapped. Undo becomes "Undoing" then "Undone" in place, and what it
// belongs to changes with it.
import { cn } from "@/design-system/cn"
import { Thumb } from "@/design-system/components/Thumb"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import { isDishPlanned, type Receipt, receiptOf } from "../receipts"
import type { ChangeGroup, ChatChange } from "../rules"
import { Swap, useEntrance } from "./motion"
import { Planned } from "./Planned"
import { StatusMark, Words } from "./ReceiptWords"
import { Tappable } from "./Tappable"

interface ReceiptProps {
	change: ChatChange
	runId: string
	undone: boolean
}

function PrimaryCard({ change, runId, undone }: ReceiptProps) {
	const gone = undone || change.undone === true
	const receipt = receiptOf(change, gone)
	return (
		<Tappable
			change={change}
			runId={runId}
			undone={gone}
			press="press-scale hover-wash"
			className={cn(
				"card-surface flex w-full items-center gap-row-gap rounded-row p-1.5 pe-2.5",
				useEntrance(),
			)}
		>
			{receipt.imageUrl ? (
				<Thumb src={receipt.imageUrl} alt="" size={44} radius="chip" />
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

/** What followed from it, said quietly: the list that changed with the plan, something remembered. Only what
 *  went wrong says more than one line. */
function QuietRow({ change, runId, undone }: ReceiptProps) {
	const gone = undone || change.undone === true
	const receipt = receiptOf(change, gone)
	const wrong = receipt.status === "attention"
	return (
		<Tappable
			change={change}
			runId={runId}
			undone={gone}
			press="press-row"
			className={cn(
				"flex min-h-8 max-w-full items-center gap-sm rounded-chip text-left text-subtitle text-label-secondary",
				wrong && "text-warning-ink",
			)}
		>
			<Icon name={wrong ? "warning" : receipt.glyph} className="shrink-0" />
			<Swap state={receipt.status} className={cn(gone && "line-through")}>
				{quietly(change, receipt)}
			</Swap>
		</Tappable>
	)
}

/** What it was, also once it is undone: the line is struck through then. */
function quietly(change: ChatChange, receipt: Receipt): string {
	if (receipt.status === "attention") return `${receipt.title}: ${receipt.subtitle}`
	const was = receipt.status === "undone" ? receiptOf(change, false) : receipt
	return was.family === "memory" && was.subtitle ? `${was.title}: ${was.subtitle}` : was.title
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
	const label = undone ? "Undone" : undoing ? "Undoing" : "Undo"
	const undoable = group.showsUndo && onUndo !== undefined
	const run = { runId: undoable ? group.runId : "", undone }
	const planned = group.primary.filter(isDishPlanned)
	const told = group.primary.filter((change) => !isDishPlanned(change))
	const followed = [...group.detail, ...group.background]
	return (
		// At most the Ask panel's width: in the wide desktop room its mark and its Undo would stand far
		// from its title. Narrower frames never reach it.
		<div className="flex max-w-(--ask-panel-width) flex-col gap-sm">
			{planned.length > 0 ? <Planned changes={planned} {...run} /> : null}
			{told.map((change) => (
				<PrimaryCard key={change.id} change={change} {...run} />
			))}
			{followed.length > 0 || undoable ? (
				<div className={cn("flex items-center justify-between gap-md", enter)}>
					{followed.length > 0 ? (
						<div className="flex min-w-0 flex-col items-start">
							{followed.map((change) => (
								<QuietRow key={change.id} change={change} {...run} />
							))}
						</div>
					) : null}
					{undoable ? (
						<Button
							size="sm"
							disabled={undone || undoing}
							aria-live="polite"
							onClick={() => onUndo(group.runId)}
							className="shrink-0"
						>
							<Icon name="undo" size="sm" />
							<Swap state={label}>{label}</Swap>
						</Button>
					) : null}
				</div>
			) : null}
		</div>
	)
}
