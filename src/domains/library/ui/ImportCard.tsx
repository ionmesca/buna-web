// An import in flight, standing in the Library grid in a recipe card's footprint (native
// ImportCard.swift, contract import-card.md): the extracted photo as soon as there is one, else a
// kernel of popcorn while Buna works, trembling once the import has its turn, burnt and on its side
// when it failed, or the source's glyph when it waits for a person. A photo that comes in while the
// kernel is there pops out of it. Where it came from stays in the corner. One badge in the
// attention grammar; the row's own title and line. Tapping a ready one opens review; anything else
// opens the Imports page, which owns the verbs.
import { useRunAction } from "@/actions"
import { cn } from "@/design-system/cn"
import { PHOTO_WASH } from "@/design-system/components/FadeImage"
import { type ImportRow, type ImportRowKind, importRow } from "../rules"
import type { ImportJob } from "../types"
import { CardText } from "./CardText"
import { SourcePicture } from "./SourcePicture"

type Tone = "quiet" | "strong" | "urgent"

const BADGES: Record<ImportRowKind, { label: string; tone: Tone; working?: boolean }> = {
	pulling: { label: "Importing", tone: "quiet", working: true },
	retrying: { label: "Importing", tone: "quiet", working: true },
	waiting: { label: "Importing", tone: "quiet", working: true },
	ready: { label: "Review", tone: "strong" },
	needs_caption: { label: "Needs you", tone: "urgent" },
	needs_text: { label: "Needs you", tone: "urgent" },
	failed: { label: "Failed", tone: "quiet" },
	stopped: { label: "Stopped", tone: "quiet" },
	saved: { label: "Saved", tone: "quiet" },
}

const TONES: Record<Tone, string> = {
	quiet: "bg-card text-action-quiet shadow-hairline",
	strong: "bg-attention-solid text-ink-on-solid",
	urgent: "bg-status-warning text-ink-on-bright",
}

/** The one in-flight arc (native ImportSpinnerArc); a still arc under reduced motion. */
export function WorkingArc({ className }: { className?: string }) {
	return (
		<span
			aria-hidden
			className={cn(
				"inline-block size-3 shrink-0 rounded-full border-[1.5px] border-current border-t-transparent",
				"animate-spin motion-reduce:animate-none",
				className,
			)}
		/>
	)
}

export interface ImportCardProps {
	job: ImportJob
	/** For the "waiting for a slot" line; defaults to now. */
	now?: number
	/** A ready job: open the review editor. */
	onReview(jobId: string): void
	/** Anything else; defaults to opening the Imports page. */
	onElsewhere?(row: ImportRow): void
	className?: string
}

export function ImportCard({ job, now, onReview, onElsewhere, className }: ImportCardProps) {
	const row = importRow(job, now ?? Date.now())
	const badge = BADGES[row.kind]
	const { run: openImports } = useRunAction("open_imports")
	const open = () => {
		if (row.kind === "ready") onReview(job.id)
		else if (onElsewhere) onElsewhere(row)
		else void openImports({})
	}
	return (
		<button
			type="button"
			onClick={open}
			aria-label={`${badge.label}. ${row.title}, ${row.line}`}
			aria-description={row.kind === "ready" ? "Opens the review" : "Opens Imports"}
			className={cn(
				"press-scale group/card flex w-full min-w-0 flex-col gap-sm rounded-card text-left outline-offset-4",
				className,
			)}
		>
			<span className="relative">
				<SourcePicture
					job={job}
					stillLife={
						badge.working ? "heatingKernel" : row.kind === "failed" ? "dudKernel" : undefined
					}
					working={badge.working && row.kind !== "waiting"}
					comesIn={badge.working || row.kind === "ready" || row.kind === "saved"}
					marked
					className={cn("aspect-[4/3] w-full rounded-card text-[calc(34px/1.3)]", PHOTO_WASH)}
				/>
				<span
					className={cn(
						"absolute top-sm left-sm flex items-center gap-xs rounded-capsule px-[9px] py-[5px] text-caption font-semibold",
						TONES[badge.tone],
					)}
				>
					{badge.working ? <WorkingArc /> : null}
					{badge.label}
				</span>
			</span>
			<CardText title={row.title} line={row.line} />
		</button>
	)
}
