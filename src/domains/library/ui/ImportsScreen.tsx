// Imports (native ImportsPageView, contract imports-list.md): every import the household started,
// grouped by who owes the next move: Needs you, Working, Done. A ready row opens review; the rest
// open their drawer. Loads as row skeletons; empty says how imports start, with the door to start
// one (a browser has no share sheet, so the import sheet opens right here).
import { useState } from "react"
import { EmptyState } from "@/design-system/components/EmptyState"
import { SkeletonGate, SkeletonRow } from "@/design-system/components/Skeleton"
import { Button } from "@/design-system/primitives/button"
import { useImports } from "../data"
import { type ImportGroup, type ImportRow, importRow } from "../rules"
import type { ImportJob } from "../types"
import { ReviewDialog } from "./ImportReview"
import { ImportDrawer, ImportRowItem } from "./ImportRowItem"
import { type ImportMode, ImportSheet } from "./ImportSheet"
import type { LeaveGuard } from "./ReviewEditor"

const GROUPS: Array<{ id: ImportGroup; title: string }> = [
	{ id: "needs_you", title: "Needs you" },
	{ id: "working", title: "Working" },
	{ id: "done", title: "Done" },
]

export interface ImportsScreenProps {
	/** The import under review (the route's `review`). */
	review?: string
	/** Held by the route's blocker: asked before Back or a link leaves a review with edits. */
	leaveGuard?: LeaveGuard
	onReview(jobId: string | undefined): void
}

type Entry = { job: ImportJob; row: ImportRow }

function ImportGroups({
	rows,
	onOpen,
}: {
	rows: Entry[]
	onOpen(job: ImportJob, row: ImportRow): void
}) {
	return (
		<div className="flex flex-col gap-xl">
			{GROUPS.map((group) => {
				const members = rows.filter((entry) => entry.row.group === group.id)
				if (members.length === 0) return null
				return (
					<section key={group.id} aria-labelledby={`imports-${group.id}`}>
						<h2
							id={`imports-${group.id}`}
							className="px-0.5 pb-xs text-group-label text-label-secondary"
						>
							{group.title}
						</h2>
						<ul className="flex flex-col divide-y divide-divider">
							{members.map(({ job, row }) => (
								<ImportRowItem key={job.id} job={job} row={row} onOpen={() => onOpen(job, row)} />
							))}
						</ul>
					</section>
				)
			})}
			<p className="px-0.5 text-caption text-label-secondary">
				Each line says what happened. Tap a row for the full story. Finished rows tidy away after a
				week.
			</p>
		</div>
	)
}

export function ImportsScreen({ review, onReview, leaveGuard }: ImportsScreenProps) {
	const imports = useImports()
	const [open, setOpen] = useState<string | null>(null)
	// The import sheet: a fresh link from the empty page, or a failed post's caption.
	const [sheet, setSheet] = useState<{ mode: ImportMode; url?: string } | null>(null)
	const now = Date.now()
	const jobs = imports.status === "ready" ? imports.data : []
	const rows = jobs.map((job) => ({ job, row: importRow(job, now) }))
	const opened = rows.find((entry) => entry.job.id === open)
	return (
		<div className="flex flex-col gap-xl px-lg pt-sm pb-[calc(var(--chrome-height)+var(--chrome-bottom-inset)+var(--spacing-xl))] desktop:pt-lg desktop:pb-xxl">
			{imports.status === "error" ? (
				<EmptyState
					icon="warning"
					title="Couldn't load your imports"
					message={imports.error.message}
					action={<Button onClick={imports.retry}>Retry</Button>}
				/>
			) : (
				<SkeletonGate
					loading={imports.status === "loading"}
					skeleton={[0, 1, 2].map((i) => <SkeletonRow key={i} />)}
				>
					{rows.length === 0 ? (
						<EmptyState
							doodle="kitchen-clock"
							title="Nothing here right now"
							message="Paste a link to a recipe. It shows up here the moment it starts."
							action={
								<Button variant="affirmative" onClick={() => setSheet({ mode: "link" })}>
									Import from a link
								</Button>
							}
						/>
					) : (
						<ImportGroups
							rows={rows}
							onOpen={(job, row) => (row.kind === "ready" ? onReview(job.id) : setOpen(job.id))}
						/>
					)}
				</SkeletonGate>
			)}
			<ImportDrawer
				job={opened?.job ?? null}
				row={opened?.row ?? null}
				onClose={() => setOpen(null)}
				onPasteCaption={() => {
					setOpen(null)
					setSheet({ mode: "caption", url: opened?.job.url || undefined })
				}}
			/>
			<ImportSheet
				open={sheet !== null}
				mode={sheet?.mode ?? "link"}
				sourceUrl={sheet?.url}
				onOpenChange={(next) => (next ? null : setSheet(null))}
			/>
			<ReviewDialog
				jobId={review ?? null}
				onClose={() => onReview(undefined)}
				leaveGuard={leaveGuard}
			/>
		</div>
	)
}
