// One import on the Imports page (native ImportsPageView row, contract import-row.md): the source's
// glyph or the extracted photo, the title, the one line saying what happened, and a pill when the
// row wants the person (Review). A ready row opens review; any other opens its drawer: the full
// story and the verbs that apply (Stop, Try again, Paste the caption, Find a similar recipe, Copy
// link, Remove from Imports).
import { useRunAction } from "@/actions"
import { cn } from "@/design-system/cn"
import { Thumb } from "@/design-system/components/Thumb"
import { Icon } from "@/design-system/icons/Icon"
import { HoldOpen } from "@/design-system/presence"
import { Button } from "@/design-system/primitives/button"
import {
	Drawer,
	DrawerContent,
	DrawerDescription,
	DrawerHeader,
	DrawerSection,
	DrawerTitle,
} from "@/design-system/primitives/drawer"
import type { ImportPill, ImportRow } from "../rules"
import type { ImportJob } from "../types"
import { sourceGlyph, WorkingArc } from "./ImportCard"

/** The pill's word. A stopped row reads "Review", as on the iPhone (#55 restyles the pill). */
const PILL_WORD: Partial<Record<ImportRow["kind"], string>> = {
	ready: "Review",
	stopped: "Review",
	failed: "Failed",
}

const PILLS: Record<ImportPill, string> = {
	urgent: "bg-status-warning text-ink-on-bright",
	strong: "bg-attention-solid text-ink-on-solid",
	soft: "bg-muted text-action-quiet",
}

export function ImportRowItem({
	job,
	row,
	onOpen,
}: {
	job: ImportJob
	row: ImportRow
	onOpen(): void
}) {
	const working = row.group === "working"
	return (
		<li>
			<button
				type="button"
				onClick={onOpen}
				className="flex min-h-(--touch-target) w-full items-center gap-md rounded-row py-sm text-left outline-offset-2 [@media(hover:hover)]:hover:bg-fill-hover"
			>
				{job.imageUrl ? (
					<Thumb src={job.imageUrl} alt="" size={44} />
				) : (
					<span className="grid size-11 shrink-0 place-items-center rounded-row bg-surface text-label-secondary shadow-hairline">
						<Icon name={sourceGlyph(job)} />
					</span>
				)}
				<span className="flex min-w-0 flex-1 flex-col">
					<span className="truncate text-row-title text-label-primary">{row.title}</span>
					<span className="flex items-center gap-xs text-subtitle text-label-secondary">
						{working ? <WorkingArc className="text-action-quiet" /> : null}
						<span className="truncate">{row.line}</span>
					</span>
				</span>
				{row.pill ? (
					<span
						className={cn("shrink-0 rounded-capsule px-sm py-0.5 text-caption", PILLS[row.pill])}
					>
						{PILL_WORD[row.kind] ?? "Needs you"}
					</span>
				) : null}
			</button>
		</li>
	)
}

export interface ImportDrawerProps {
	job: ImportJob | null
	row: ImportRow | null
	onClose(): void
	onPasteCaption(): void
}

export function ImportDrawer({ job, row, ...on }: ImportDrawerProps) {
	return (
		<HoldOpen value={job && row && { job, row }}>
			{(shown) => <ImportStory {...shown} {...on} />}
		</HoldOpen>
	)
}

function ImportStory({
	job,
	row,
	onClose,
	onPasteCaption,
}: ImportDrawerProps & { job: ImportJob; row: ImportRow }) {
	return (
		<Drawer open onOpenChange={(open) => (open ? null : onClose())}>
			<DrawerContent>
				<DrawerHeader>
					<DrawerTitle>{row.title}</DrawerTitle>
					<DrawerDescription>{row.story}</DrawerDescription>
				</DrawerHeader>
				<DrawerSection>
					<ImportVerbs job={job} row={row} onClose={onClose} onPasteCaption={onPasteCaption} />
				</DrawerSection>
			</DrawerContent>
		</Drawer>
	)
}

function ImportVerbs({
	job,
	row,
	onClose,
	onPasteCaption,
}: ImportDrawerProps & { job: ImportJob; row: ImportRow }) {
	const stop = useRunAction("cancel_import")
	const retry = useRunAction("retry_import")
	const remove = useRunAction("remove_import")
	const ask = useRunAction("open_ask")
	const act = async (run: () => Promise<unknown>) => {
		await run()
		onClose()
	}
	const url = job.url
	const needsText = row.kind === "needs_caption" || row.kind === "needs_text"
	return (
		<>
			{needsText ? (
				<Button variant="row" onClick={onPasteCaption}>
					Paste the caption
					<Icon name="paste" />
				</Button>
			) : null}
			{row.canRetry ? (
				<Button variant="row" onClick={() => void act(() => retry.run({ jobId: job.id }))}>
					Try again
					<Icon name="retry" />
				</Button>
			) : null}
			{row.canFindSimilar && url ? (
				<Button
					variant="row"
					onClick={() =>
						void act(() => ask.run({ open: true, draft: `Find me a recipe like this one: ${url}` }))
					}
				>
					Find a similar recipe
					<Icon name="search" />
				</Button>
			) : null}
			{url ? (
				<Button
					variant="row"
					onClick={() => void navigator.clipboard?.writeText(url).then(onClose, onClose)}
				>
					Copy link
					<Icon name="copy" />
				</Button>
			) : null}
			{row.canRemove ? (
				<Button
					variant="row"
					className="text-error-ink"
					onClick={() => void act(() => remove.run({ jobId: job.id }))}
				>
					Remove from Imports
					<Icon name="delete" />
				</Button>
			) : null}
			{row.canStop ? (
				<Button
					variant="row"
					className="text-error-ink"
					onClick={() => void act(() => stop.run({ jobId: job.id }))}
				>
					Stop this import
					<Icon name="stop" />
				</Button>
			) : null}
		</>
	)
}
