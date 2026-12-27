// One import on the Imports page (native ImportsPageView row, contract import-row.md): the photo it
// found or the glyph of its source, the title, the one line saying what happened, and at the end how
// it stands. A row that wants the person wears one button-like mark, always "Review": its colour
// says how much it matters, the line says why. The others wear a quiet glyph in the same place.
// A ready row opens review; any other opens its menu, with the full story and the verbs that apply.
// The verbs alone are also on the row's ⋯ (a pointer resting on it) and on a right-click or a long
// press. A ready row goes with Remove from Imports, as on the iPhone; it holds a recipe, so it asks first.
import { type ReactNode, useEffect, useState } from "react"
import { useRunAction } from "@/actions"
import { useBackend } from "@/backend"
import { cn } from "@/design-system/cn"
import { AdaptiveMenu, type MenuRow } from "@/design-system/components/AdaptiveMenu"
import { BunaLoader } from "@/design-system/components/BunaLoader"
import { IconButton } from "@/design-system/components/IconButton"
import { listItem } from "@/design-system/components/ListMotion"
import { Icon } from "@/design-system/icons/Icon"
import { HoldOpen } from "@/design-system/presence"
import type { ImportPill, ImportRow } from "../rules"
import type { ImportJob } from "../types"
import { Title } from "./CardText"
import { SourcePicture } from "./SourcePicture"

const PILLS: Record<ImportPill, string> = {
	urgent: "bg-status-warning text-ink-on-bright",
	strong: "bg-attention-solid text-ink-on-solid",
	soft: "bg-muted text-action-quiet",
}

/** The imports this browser has shown at work. A finished one moves to its own group, so its row is drawn
 *  anew there and could not know by itself. */
const seenWorking = new Set<string>()

/** For a moment after an import that was shown at work has finished. */
function useJustDone(id: string, row: ImportRow) {
	const { clock } = useBackend()
	const done = row.group === "done"
	const working = !done && !row.pill && row.kind !== "waiting"
	const [just, setJust] = useState(() => done && seenWorking.has(id))
	useEffect(() => {
		if (working) seenWorking.add(id)
		else seenWorking.delete(id)
	}, [id, working])
	useEffect(() => (just ? clock.after(2000, () => setJust(false)) : undefined), [just, clock])
	return just
}

/** How it stands: the mark at the end of the row. The row's line says the same in words. */
function Standing({ id, row }: { id: string; row: ImportRow }) {
	const justDone = useJustDone(id, row)
	if (row.pill)
		return (
			<span
				className={cn(
					"shrink-0 rounded-capsule px-row-gap py-[7px] text-subtitle-strong desktop:px-md desktop:py-xs",
					PILLS[row.pill],
				)}
			>
				Review
			</span>
		)
	let glyph: ReactNode = <BunaLoader />
	if (row.kind === "waiting")
		glyph = <Icon name="clock" size="md" className="text-label-secondary" />
	if (row.group === "done") glyph = <Icon name="done" size="md" className="text-affirmative-ink" />
	if (justDone) glyph = <BunaLoader done />
	return <span className="grid size-xxl shrink-0 place-items-center">{glyph}</span>
}

export interface ImportRowItemProps {
	job: ImportJob
	row: ImportRow
	onOpen(): void
	/** Its menu is up. */
	open?: boolean
	/** The ⋯ a resting pointer finds: this import's verbs. */
	onOptions?(): void
}

export function ImportRowItem({ job, row, onOpen, open, onOptions }: ImportRowItemProps) {
	return (
		<li
			{...listItem(job.id)}
			data-menu-for={job.id}
			data-menu-open={open ? "" : undefined}
			className="press-row flex items-center rounded-row data-menu-open:bg-muted"
		>
			<button
				type="button"
				data-row-body
				onClick={onOpen}
				className={cn(
					"flex min-w-0 flex-1 items-center gap-lg rounded-row px-xl py-2.5 text-left outline-offset-[-2px]",
					"desktop:gap-row-gap desktop:py-sm desktop:pr-xs desktop:pl-sm",
				)}
			>
				<SourcePicture
					job={job}
					className="size-17 rounded-row text-[calc(28px/1.3)] desktop:size-10 desktop:text-[calc(20px/1.3)]"
				/>
				<span className="flex min-w-0 flex-1 flex-col gap-0.5">
					<span className="line-clamp-2 text-row-title text-label-primary [overflow-wrap:anywhere]">
						<Title>{row.title}</Title>
					</span>
					<span className="line-clamp-2 text-subtitle text-label-secondary">{row.line}</span>
				</span>
				<Standing id={job.id} row={row} />
			</button>
			{onOptions ? (
				<span className="hidden w-11 shrink-0 justify-center desktop:flex">
					<IconButton
						icon="more"
						size="desktop"
						aria-label={`Import actions, ${row.title}`}
						aria-haspopup="menu"
						onClick={onOptions}
						className="row-more text-label-secondary"
					/>
				</span>
			) : null}
		</li>
	)
}

export interface ImportMenuProps {
	job: ImportJob | null
	row: ImportRow | null
	onClose(): void
	onPasteCaption(jobId: string): void
	/** Leave out where photos can't be sent. */
	onAttach?(jobId: string): void
	onDiscard(jobId: string): void
}

/** One import's story and its verbs, from the thumb on the phone or on the row on the desktop. */
export function ImportMenu({ job, row, onClose, ...asks }: ImportMenuProps) {
	const verbs = useImportVerbs(asks)
	return (
		<HoldOpen value={job && row && { job, row }}>
			{(shown) => (
				<AdaptiveMenu
					open
					onOpenChange={(open) => !open && onClose()}
					label={shown.row.title}
					description={shown.row.story}
					align="end"
					sections={[{ rows: verbs(shown.job, shown.row) }]}
				/>
			)}
		</HoldOpen>
	)
}

/** What can be done with an import, as menu rows. */
export function useImportVerbs({
	onPasteCaption,
	onAttach,
	onDiscard,
}: Pick<ImportMenuProps, "onPasteCaption" | "onAttach" | "onDiscard">) {
	const stop = useRunAction("cancel_import")
	const retry = useRunAction("retry_import")
	const remove = useRunAction("remove_import")
	const ask = useRunAction("open_ask")
	return (job: ImportJob, row: ImportRow): MenuRow[] => {
		const url = job.url
		const rows: MenuRow[] = []
		if (row.kind === "needs_caption" || row.kind === "needs_text")
			rows.push({
				label: "Paste the caption",
				icon: "paste",
				onSelect: () => onPasteCaption(job.id),
			})
		if (row.canAttach && onAttach)
			rows.push({ label: "Attach a photo", icon: "camera", onSelect: () => onAttach(job.id) })
		if (row.canRetry)
			rows.push({
				label: "Retry",
				icon: "retry",
				onSelect: () => void retry.run({ jobId: job.id }),
			})
		if (row.canFindSimilar && url)
			rows.push({
				label: "Find a similar recipe",
				icon: "search",
				onSelect: () =>
					void ask.run({ open: true, draft: `Find me a recipe like this one: ${url}` }),
			})
		if (url)
			rows.push({
				label: "Copy link",
				icon: "copy",
				onSelect: () => void navigator.clipboard?.writeText(url).catch(() => undefined),
			})
		if (row.canRemove || row.kind === "ready")
			rows.push({
				label: "Remove from Imports",
				icon: "delete",
				destructive: true,
				onSelect: () =>
					row.kind === "ready" ? onDiscard(job.id) : void remove.run({ jobId: job.id }),
			})
		if (row.canStop)
			rows.push({
				label: "Stop import",
				icon: "stop",
				destructive: true,
				onSelect: () => void stop.run({ jobId: job.id }),
			})
		return rows
	}
}
