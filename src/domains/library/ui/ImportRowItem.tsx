// One import in a list (native ImportsPageView row, contract import-row.md): the kernel it is while Buna
// reads it or the photo it found, the title, and the one line saying what happened. At its end stands what
// it needs from the person, as a button that does it; else how it is getting on, or where it was saved from.
// A press on a ready row opens its review, on a saved one its recipe, on any other its menu: the whole story and
// the verbs that apply. The verbs alone are on a right-click or a long press, and on a ready row's ⋯. A ready
// row holds a recipe, so removing it asks first; a saved one only leads to its recipe.
import { type ReactNode, useEffect, useState } from "react"
import { useRunAction } from "@/actions"
import { useBackend } from "@/backend"
import {
	AdaptiveMenu,
	type MenuRow,
	type MenuSection,
} from "@/design-system/components/AdaptiveMenu"
import { BunaLoader } from "@/design-system/components/BunaLoader"
import { IconButton } from "@/design-system/components/IconButton"
import { listItem } from "@/design-system/components/ListMotion"
import { Icon } from "@/design-system/icons/Icon"
import { HoldOpen } from "@/design-system/presence"
import { Button } from "@/design-system/primitives/button"
import { useFocusKept } from "@/lib/focus-kept"
import { type ImportRow, sourceName } from "../rules"
import type { ImportJob } from "../types"
import { Title } from "./CardText"
import { SourcePicture, stateOf } from "./SourcePicture"

/** The imports this browser has shown at work. A finished one moves to its own group, so its row is drawn
 *  anew there and could not know by itself. */
const seenWorking = new Set<string>()

/** For a moment after an import that was shown at work has finished. */
function useJustDone(id: string, row: ImportRow) {
	const { clock } = useBackend()
	const done = row.group === "done"
	const working = row.kind === "pulling" || row.kind === "retrying"
	const [just, setJust] = useState(() => done && seenWorking.has(id))
	useEffect(() => {
		if (working) seenWorking.add(id)
		else seenWorking.delete(id)
	}, [id, working])
	useEffect(() => (just ? clock.after(2000, () => setJust(false)) : undefined), [just, clock])
	return just
}

/** How it is getting on, at the end of a row that needs nothing. The row's line says the same in words. */
function Standing({ job, row }: { job: ImportJob; row: ImportRow }) {
	const justDone = useJustDone(job.id, row)
	let sign: ReactNode = <BunaLoader />
	if (justDone) sign = <BunaLoader done />
	else if (row.group === "done")
		sign = <span className="text-subtitle text-label-secondary">{sourceName(job)}</span>
	else if (row.kind === "waiting")
		sign = <Icon name="clock" size="md" className="text-label-secondary" />
	return <span className="grid h-xxl min-w-xxl shrink-0 place-items-center">{sign}</span>
}

export interface ImportRowItemProps {
	job: ImportJob
	row: ImportRow
	onOpen(): void
	/** Its menu is up. */
	open?: boolean
	/** The one thing it needs from the person. */
	verb?: MenuRow
	/** Its menu: from ⋯ on a ready row, whose press opens the review. */
	onOptions(): void
}

export function ImportRowItem({ job, row, onOpen, open, verb, onOptions }: ImportRowItemProps) {
	const saved = row.kind === "saved"
	const ready = row.kind === "ready"
	return (
		<li
			// Its button goes with the press (Retry): the row has the focus then.
			{...useFocusKept<HTMLLIElement>()}
			{...listItem(job.id)}
			data-menu-for={job.id}
			data-menu-open={open ? "" : undefined}
			className="press-row flex items-center gap-sm rounded-row pr-sm data-menu-open:bg-muted"
		>
			<button
				type="button"
				data-row-body
				onClick={onOpen}
				className="flex min-w-0 flex-1 items-center gap-md rounded-row py-sm pl-sm text-left outline-offset-[-2px]"
			>
				<SourcePicture
					job={job}
					{...stateOf(row)}
					marked={!saved}
					small
					className="size-17 rounded-row text-[calc(28px/1.3)] desktop:size-13 desktop:text-[calc(20px/1.3)]"
				/>
				<span className="flex min-w-0 flex-1 flex-col gap-0.5">
					<span className="line-clamp-2 text-row-title text-label-primary [overflow-wrap:anywhere]">
						<Title>{row.title}</Title>
					</span>
					<span className={saved ? "sr-only" : "line-clamp-2 text-subtitle text-label-secondary"}>
						{row.line}
					</span>
				</span>
				{verb ? null : <Standing job={job} row={row} />}
			</button>
			{ready ? (
				<IconButton
					icon="more"
					size="desktop"
					aria-label={`More, ${row.title}`}
					aria-haspopup="menu"
					onClick={onOptions}
					className="row-more text-label-secondary max-desktop:hidden"
				/>
			) : null}
			{verb ? (
				<Button
					className="desktop:min-h-9 desktop:px-md desktop:text-subtitle-strong"
					aria-label={`${verb.label}, ${row.title}`}
					onClick={verb.onSelect}
				>
					{verb.label}
				</Button>
			) : null}
		</li>
	)
}

export interface ImportMenuProps {
	/** The import whose menu is up; null closes it. */
	row: ImportRow | null
	sections: readonly MenuSection[]
	onClose(): void
}

/** One import's story and its verbs, from the thumb on the phone or on the row on the desktop. */
export function ImportMenu({ row, sections, onClose }: ImportMenuProps) {
	return (
		<HoldOpen value={row && { row, sections }}>
			{(shown) => (
				<AdaptiveMenu
					open
					onOpenChange={(open) => !open && onClose()}
					label={shown.row.title}
					description={shown.row.story}
					align="end"
					sections={shown.sections}
				/>
			)}
		</HoldOpen>
	)
}

export interface ImportAsks {
	onReview(jobId: string): void
	/** Asks for the text a post kept to itself. */
	onText(sourceUrl?: string): void
	/** Asks for photos instead. Absent where photos can't be sent. */
	onPhoto?(sourceUrl?: string): void
	/** A recipe that waits for its review is about to go: ask. */
	onDiscard(jobId: string): void
}

/** What an import needs from the person, and all that can be done with it. */
export function useImportVerbs({ onReview, onText, onPhoto, onDiscard }: ImportAsks) {
	const stop = useRunAction("cancel_import")
	const retry = useRunAction("retry_import")
	const remove = useRunAction("remove_import")
	const ask = useRunAction("open_ask")
	const mainOf = (job: ImportJob, row: ImportRow): MenuRow | undefined => {
		if (row.kind === "ready")
			return { label: "Look", icon: "recipe", onSelect: () => onReview(job.id) }
		if (row.kind === "needs_caption" || row.kind === "needs_text")
			return { label: "Add the text", icon: "paste", onSelect: () => onText(job.url) }
		if (row.canRetry)
			return {
				label: "Retry",
				icon: "retry",
				onSelect: () => void retry.run({ jobId: job.id }),
			}
		return undefined
	}
	const rowsOf = (job: ImportJob, row: ImportRow): MenuRow[] => {
		if (row.kind === "saved") return []
		const url = job.url
		const main = mainOf(job, row)
		const rows = main ? [main] : []
		if (row.canAttach && onPhoto)
			rows.push({ label: "Attach a photo", icon: "camera", onSelect: () => onPhoto(url) })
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
				label: "Remove",
				icon: "delete",
				destructive: true,
				onSelect: () =>
					row.kind === "ready" ? onDiscard(job.id) : void remove.run({ jobId: job.id }),
			})
		if (row.canStop)
			rows.push({
				label: "Stop",
				icon: "stop",
				destructive: true,
				onSelect: () => void stop.run({ jobId: job.id }),
			})
		return rows
	}
	return { mainOf, rowsOf }
}
