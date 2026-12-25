// An import in flight, standing in the Library grid in a recipe card's footprint (native
// ImportCard.swift, contract import-card.md): the extracted photo as soon as there is one, else a
// kettle coming to the boil while Buna works, burnt toast when it failed, or the source's glyph when
// it waits for a person. Where it came from stays in the corner. One badge in the attention grammar;
// the row's own title and line. Tapping a ready one opens review; anything else opens the Imports
// page, which owns the verbs.
import { useRunAction } from "@/actions"
import { cn } from "@/design-system/cn"
import { FadeImage, ImageFrame, PHOTO_WASH } from "@/design-system/components/DishPlate"
import { StillLife } from "@/design-system/components/StillLife"
import { Icon, type IconName } from "@/design-system/icons/Icon"
import { type ImportRow, type ImportRowKind, importRow } from "../rules"
import type { ImportJob } from "../types"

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

/** The glyph for where it came from (native PlatformGlyph). */
export function sourceGlyph(job: Pick<ImportJob, "platform" | "intake" | "url">): IconName {
	if (job.platform === "instagram") return "instagram"
	if (job.platform === "youtube") return "youtube"
	if (job.platform === "tiktok") return "video"
	if (job.intake === "attachment") return "camera"
	if (job.intake === "text" || !job.url) return "note"
	return "globe"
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
	const picture = badge.working ? "kettle" : row.kind === "failed" ? "toast" : null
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
			<ImageFrame className={cn("relative aspect-[4/3] w-full rounded-card", PHOTO_WASH)}>
				{job.imageUrl ? (
					<FadeImage src={job.imageUrl} alt="" loading="lazy" />
				) : (
					<span className="absolute inset-0 grid place-items-center bg-surface text-[calc(28px/1.3)] text-label-secondary">
						{picture ? (
							<StillLife name={picture} className="w-full" />
						) : (
							<Icon name={sourceGlyph(job)} />
						)}
					</span>
				)}
				{job.imageUrl || picture ? (
					<span className="absolute bottom-sm left-sm grid size-7 place-items-center rounded-full bg-card text-action-quiet shadow-hairline">
						<Icon name={sourceGlyph(job)} size="sm" />
					</span>
				) : null}
				<span
					className={cn(
						"absolute top-sm left-sm flex items-center gap-xs rounded-capsule px-sm py-0.5 text-caption",
						TONES[badge.tone],
					)}
				>
					{badge.working ? <WorkingArc /> : null}
					{badge.label}
				</span>
			</ImageFrame>
			<span className="flex min-w-0 flex-col gap-0.5 px-0.5">
				<span className="line-clamp-2 text-subtitle-strong text-label-primary [overflow-wrap:anywhere]">
					{row.title}
				</span>
				<span className="truncate text-caption text-label-secondary">{row.line}</span>
			</span>
		</button>
	)
}
