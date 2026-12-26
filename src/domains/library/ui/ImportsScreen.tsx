// Imports (native ImportsPageView, contract imports-list.md): every import the household started,
// grouped by who owes the next move: Needs you, Working, Done. A ready row opens review, a saved
// one its recipe; the rest open their menu, and a right-click or a long press on any row opens its verbs there. How many are
// stuck without you stands beside the title. Loads as row skeletons; empty says how imports start, with the door to start
// one (a browser has no share sheet, so the import sheet opens right here).
import { type ReactNode, useState } from "react"
import { useRunAction } from "@/actions"
import { CountBadge } from "@/design-system/components/CountBadge"
import { EmptyState } from "@/design-system/components/EmptyState"
import { ListMotion, listItem } from "@/design-system/components/ListMotion"
import { PointerMenu } from "@/design-system/components/PointerMenu"
import { SkeletonGate } from "@/design-system/components/Skeleton"
import { Button } from "@/design-system/primitives/button"
import { useImports } from "../data"
import { type ImportGroup, type ImportRow, importRow, importsSummary } from "../rules"
import type { ImportJob } from "../types"
import type { FrameComponent } from "./CollectionScreen"
import { DiscardQuestion, useDiscard } from "./ImportDiscard"
import { ReviewDialog } from "./ImportReview"
import { ImportMenu, ImportRowItem, useImportVerbs } from "./ImportRowItem"
import { ImportSheet } from "./ImportSheet"
import { useCanAttach } from "./import-files"
import { ROWS } from "./layout"
import type { LeaveGuard } from "./ReviewEditor"
import { ImportsSkeleton } from "./Skeletons"

const BACK = { href: "/library", action: "go_library", label: "Library" }

const GROUPS: Array<{ id: ImportGroup; title: string }> = [
	{ id: "needs_you", title: "Needs you" },
	{ id: "working", title: "Working" },
	{ id: "done", title: "Done" },
]

export interface ImportsScreenProps {
	/** The shell's frame, with the page's name and its count. */
	Frame?: FrameComponent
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

interface ImportGroupsProps {
	rows: Entry[]
	/** The import whose menu is up. */
	open: string | null
	onOpen(job: ImportJob, row: ImportRow): void
	onOptions(job: ImportJob): void
	onPasteCaption(jobId: string): void
	onAttach?(jobId: string): void
	/** A recipe that waits for its review is about to go: ask. */
	onDiscard(jobId: string): void
}

function ImportGroups({ rows, open, onOpen, onOptions, ...asks }: ImportGroupsProps) {
	const verbs = useImportVerbs(asks)
	const sectionsFor = (id: string) => {
		const entry = rows.find(({ job }) => job.id === id)
		const verbsOf = entry ? verbs(entry.job, entry.row) : []
		return verbsOf.length > 0 ? [{ rows: verbsOf }] : []
	}
	const groups = GROUPS.map((group) => ({
		...group,
		members: rows.filter((entry) => entry.row.group === group.id),
	})).filter((group) => group.members.length > 0)
	const order = groups
		.flatMap(({ id, members }) => [`#${id}`, ...members.map(({ job }) => job.id)])
		.concat("#note")
	return (
		<ListMotion order={order}>
			<PointerMenu sectionsFor={sectionsFor} className="flex flex-col gap-xl">
				{groups.map(({ id, title, members }) => (
					<section key={id} aria-labelledby={`imports-${id}`}>
						<h2
							{...listItem(`#${id}`)}
							id={`imports-${id}`}
							className="pb-xs text-group-label text-label-secondary"
						>
							{title}
						</h2>
						<ul className={ROWS}>
							{members.map(({ job, row }) => (
								<ImportRowItem
									key={job.id}
									job={job}
									row={row}
									open={job.id === open}
									onOpen={() => onOpen(job, row)}
									onOptions={() => onOptions(job)}
								/>
							))}
						</ul>
					</section>
				))}
				<p {...listItem("#note")} className="text-caption text-label-secondary">
					Finished rows tidy away after a week.
				</p>
			</PointerMenu>
		</ListMotion>
	)
}

/** The page's name in the shell's frame, and beside it how many are stuck without you. */
function ImportsPage({
	Frame,
	rows,
	children,
}: {
	Frame?: FrameComponent
	rows: Entry[]
	children: ReactNode
}) {
	if (!Frame) return children
	const { needsYou, line } = importsSummary(rows.map((entry) => entry.row))
	return (
		<Frame title="Imports" back={BACK} badge={<CountBadge count={needsYou} label={line} />}>
			{children}
		</Frame>
	)
}

/** Says how imports start on the web, with the door to start one. */
function NoImports({ onImport }: { onImport(): void }) {
	return (
		<EmptyState
			art="coldKernel"
			title="Nothing here right now"
			message="Paste a link to a recipe. It shows up here the moment it starts."
			action={
				<Button variant="affirmative" onClick={onImport}>
					Import from a link
				</Button>
			}
		/>
	)
}

/** A tap on a row: its review, the recipe it became, or what else can be done with it. */
function useOpenRow(onReview: (jobId: string) => void, onMenu: (jobId: string) => void) {
	const openRecipe = useRunAction("open_recipe")
	return (job: ImportJob, row: ImportRow) => {
		if (row.kind === "ready") return onReview(job.id)
		if (row.kind === "saved" && job.recipeId) return void openRecipe.run({ recipeId: job.recipeId })
		onMenu(job.id)
	}
}

/** What a stuck row still needs, asked for in the import sheet: the post's caption, or a photo of
 *  the recipe (with its link, if it had one). A fresh link opens through the route's `sheet`. */
function useRescue(jobs: ImportJob[]) {
	const [rescue, setRescue] = useState<{ mode: "caption" | "link"; url?: string } | null>(null)
	const canAttach = useCanAttach()
	const ask = (mode: "caption" | "link") => (jobId: string) =>
		setRescue({ mode, url: jobs.find((job) => job.id === jobId)?.url })
	return {
		rescue,
		endRescue: () => setRescue(null),
		onPasteCaption: ask("caption"),
		...(canAttach ? { onAttach: ask("link") } : {}),
	}
}

export function ImportsScreen({
	Frame,
	review,
	onReview,
	leaveGuard,
	sheet,
	onSheet,
}: ImportsScreenProps) {
	const imports = useImports()
	const [open, setOpen] = useState<string | null>(null)
	const [discarding, setDiscarding] = useState<string | null>(null)
	const { gone, discard } = useDiscard()
	const now = Date.now()
	const jobs = imports.status === "ready" ? imports.data.filter((job) => job.id !== gone) : []
	const rows = jobs.map((job) => ({ job, row: importRow(job, now) }))
	const opened = rows.find((entry) => entry.job.id === open)
	const openRow = useOpenRow(onReview, setOpen)
	const { rescue, endRescue, ...rescues } = useRescue(jobs)
	const asks = { ...rescues, onDiscard: setDiscarding }
	return (
		<ImportsPage Frame={Frame} rows={rows}>
			<div className="flex flex-col gap-xl px-xl pt-sm desktop:px-lg desktop:pt-lg desktop:pb-xxl">
				{imports.status === "error" ? (
					<EmptyState
						art="toast"
						title="Couldn't load your imports"
						message={imports.error.message}
						action={<Button onClick={imports.retry}>Retry</Button>}
					/>
				) : (
					<SkeletonGate loading={imports.status === "loading"} skeleton={<ImportsSkeleton />}>
						{rows.length === 0 ? (
							<NoImports onImport={() => onSheet?.("import")} />
						) : (
							<ImportGroups
								rows={rows}
								open={open}
								onOpen={openRow}
								onOptions={(job) => setOpen(job.id)}
								{...asks}
							/>
						)}
					</SkeletonGate>
				)}
				<ImportMenu
					job={opened?.job ?? null}
					row={opened?.row ?? null}
					onClose={() => setOpen(null)}
					{...asks}
				/>
				<DiscardQuestion
					jobId={discarding}
					onClose={() => setDiscarding(null)}
					onDiscard={(jobId) => void discard(jobId)}
				/>
				<ImportSheet
					open={rescue !== null || sheet === "import"}
					mode={rescue?.mode ?? "link"}
					sourceUrl={rescue?.url}
					attach={rescue?.mode === "link"}
					leaveGuard={leaveGuard}
					onOpenChange={(next) => {
						if (next) return
						if (rescue) endRescue()
						else onSheet?.(undefined)
					}}
				/>
				<ReviewDialog
					jobId={review ?? null}
					onClose={() => onReview(undefined)}
					leaveGuard={leaveGuard}
				/>
			</div>
		</ImportsPage>
	)
}
