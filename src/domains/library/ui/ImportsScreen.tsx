// Imports (native ImportsPageView, contract imports-list.md): every import the household started,
// grouped by who owes the next move: Needs you, Working, Done. A ready row opens review, a saved
// one its recipe; the rest open their drawer. Loads as row skeletons; empty says how imports start, with the door to start
// one (a browser has no share sheet, so the import sheet opens right here).
import { useState } from "react"
import { useRunAction } from "@/actions"
import { EmptyState } from "@/design-system/components/EmptyState"
import { SkeletonGate, SkeletonRow } from "@/design-system/components/Skeleton"
import { Button } from "@/design-system/primitives/button"
import { useImports } from "../data"
import { type ImportGroup, type ImportRow, importRow } from "../rules"
import type { ImportJob } from "../types"
import { ReviewDialog } from "./ImportReview"
import { ImportDrawer, ImportRowItem } from "./ImportRowItem"
import { ImportSheet } from "./ImportSheet"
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
	/** The import sheet the empty page opened (the route's `sheet`), and how to open or close it. */
	sheet?: "import"
	onSheet?(next: "import" | undefined): void
}

type Entry = { job: ImportJob; row: ImportRow }

function ImportGroups({
	rows,
	onReview,
	onDrawer,
}: {
	rows: Entry[]
	onReview(jobId: string): void
	onDrawer(jobId: string): void
}) {
	const openRecipe = useRunAction("open_recipe")
	const onOpen = (job: ImportJob, row: ImportRow) =>
		row.kind === "ready"
			? onReview(job.id)
			: row.kind === "saved" && job.recipeId
				? void openRecipe.run({ recipeId: job.recipeId })
				: onDrawer(job.id)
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

export function ImportsScreen({
	review,
	onReview,
	leaveGuard,
	sheet,
	onSheet,
}: ImportsScreenProps) {
	const imports = useImports()
	const [open, setOpen] = useState<string | null>(null)
	// A failed post's caption, pasted here (a fresh link opens through the route's `sheet`).
	const [caption, setCaption] = useState<string | null>(null)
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
								<Button variant="affirmative" onClick={() => onSheet?.("import")}>
									Import from a link
								</Button>
							}
						/>
					) : (
						<ImportGroups rows={rows} onReview={onReview} onDrawer={setOpen} />
					)}
				</SkeletonGate>
			)}
			<ImportDrawer
				job={opened?.job ?? null}
				row={opened?.row ?? null}
				onClose={() => setOpen(null)}
				onPasteCaption={() => {
					setOpen(null)
					setCaption(opened?.job.url ?? "")
				}}
			/>
			<ImportSheet
				open={caption !== null || sheet === "import"}
				mode={caption !== null ? "caption" : "link"}
				sourceUrl={caption || undefined}
				onOpenChange={(next) => {
					if (next) return
					if (caption !== null) setCaption(null)
					else onSheet?.(undefined)
				}}
			/>
			<ReviewDialog
				jobId={review ?? null}
				onClose={() => onReview(undefined)}
				leaveGuard={leaveGuard}
			/>
		</div>
	)
}
