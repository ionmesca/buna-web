// One import on the Imports page (native ImportsPageView row, contract import-row.md): the source's
// glyph or the extracted photo, the title, the one line saying what happened, and a pill when the
// row wants the person (Review). A ready row opens review; any other opens its menu: the full
// story and the verbs that apply (Stop, Try again, Paste the caption, Find a similar recipe, Copy
// link, Remove from Imports).
import { useRunAction } from "@/actions"
import { cn } from "@/design-system/cn"
import { AdaptiveMenu, type MenuRow } from "@/design-system/components/AdaptiveMenu"
import { Thumb } from "@/design-system/components/Thumb"
import { Icon } from "@/design-system/icons/Icon"
import { HoldOpen } from "@/design-system/presence"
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
				className="press-row flex min-h-(--touch-target) w-full items-center gap-md rounded-row py-sm text-left outline-offset-2"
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

export interface ImportMenuProps {
	job: ImportJob | null
	row: ImportRow | null
	onClose(): void
	onPasteCaption(): void
}

export function ImportMenu({ job, row, ...on }: ImportMenuProps) {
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
}: ImportMenuProps & { job: ImportJob; row: ImportRow }) {
	return (
		<AdaptiveMenu
			open
			onOpenChange={(open) => !open && onClose()}
			label={row.title}
			description={row.story}
			align="end"
			sections={[{ rows: useImportVerbs(job, row, onPasteCaption) }]}
		/>
	)
}

function useImportVerbs(job: ImportJob, row: ImportRow, onPasteCaption: () => void): MenuRow[] {
	const stop = useRunAction("cancel_import")
	const retry = useRunAction("retry_import")
	const remove = useRunAction("remove_import")
	const ask = useRunAction("open_ask")
	const url = job.url
	const rows: MenuRow[] = []
	if (row.kind === "needs_caption" || row.kind === "needs_text")
		rows.push({ label: "Paste the caption", icon: "paste", onSelect: onPasteCaption })
	if (row.canRetry)
		rows.push({
			label: "Try again",
			icon: "retry",
			onSelect: () => void retry.run({ jobId: job.id }),
		})
	if (row.canFindSimilar && url)
		rows.push({
			label: "Find a similar recipe",
			icon: "search",
			onSelect: () => void ask.run({ open: true, draft: `Find me a recipe like this one: ${url}` }),
		})
	if (url)
		rows.push({
			label: "Copy link",
			icon: "copy",
			onSelect: () => void navigator.clipboard?.writeText(url).catch(() => undefined),
		})
	if (row.canRemove)
		rows.push({
			label: "Remove from Imports",
			icon: "delete",
			destructive: true,
			onSelect: () => void remove.run({ jobId: job.id }),
		})
	if (row.canStop)
		rows.push({
			label: "Stop this import",
			icon: "stop",
			destructive: true,
			onSelect: () => void stop.run({ jobId: job.id }),
		})
	return rows
}
