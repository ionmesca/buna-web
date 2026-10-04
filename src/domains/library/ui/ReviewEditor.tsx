// The review editor (native ImportReviewView, contract import-review.md): the last look at a
// machine extraction before it joins the Library. Title, servings, ingredient lines and steps are
// editable; the source is credited; what the extraction doubted is marked. Save runs `save_import`;
// Close asks first only when there are edits to lose, and never touches the import itself.
import { type RefObject, useEffect, useId, useMemo, useState } from "react"
import { useRunAction } from "@/actions"
import { resolveHref } from "@/backend"
import { cn } from "@/design-system/cn"
import { ConfirmDialog } from "@/design-system/components/ConfirmDialog"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import { FIELD } from "@/design-system/primitives/input"
import type { ImportReview } from "../reads"
import {
	doubtfulRows,
	draftFromExtraction,
	draftProblem,
	type Extraction,
	keptLines,
	reviewIssues,
} from "../review"
import { shortLabel } from "../rules"
import type { ImportDraft, ImportIssue } from "../types"
import { DOUBT_HINT, DOUBTED, ReviewLines } from "./ReviewLines"

export interface ReviewEditorProps {
	review: Omit<ImportReview, "extracted"> & { extracted: Extraction }
	onClose(): void
	onSaved?(saved: { recipeId: string; slug: string | null }): void
	closeGuard?: CloseGuard
}

/** Asked before the sheet around the editor closes: false while the discard question is up. */
export type CloseGuard = RefObject<(() => boolean) | null>

function SourceCredit({ url }: { url?: string }) {
	if (!url) return null
	const link = resolveHref(url)
	const label = shortLabel(url)
	return (
		<p className="flex items-center gap-xs text-subtitle text-label-secondary">
			<Icon name="link" />
			<span className="shrink-0">Imported from</span>
			{link.kind === "external" ? (
				<a
					href={link.href}
					rel={link.rel}
					target={link.target}
					className="min-w-0 truncate underline"
				>
					{label}
				</a>
			) : (
				<span className="min-w-0 truncate">{label}</span>
			)}
		</p>
	)
}

function Provenance({
	url,
	readiness,
	issues,
}: {
	url?: string
	readiness?: string
	issues: ImportIssue[]
}) {
	const ready = readiness === "cook_ready"
	return (
		<>
			<div className="flex flex-col gap-xs">
				<SourceCredit url={url} />
				<p className="flex items-center gap-xs text-subtitle text-label-secondary">
					<Icon name={ready ? "verified" : "warning"} />
					{ready ? "Cook details verified" : "Cook details need review"}
				</p>
			</div>
			{issues.length > 0 ? (
				<ul className="flex flex-col gap-xs rounded-card bg-card p-md shadow-hairline">
					{issues.map((issue) => (
						<li key={issue.code} className="flex items-start gap-sm text-subtitle">
							<span className="pt-0.5 text-warning-ink">
								<Icon name="warning" />
							</span>
							{issue.message}
						</li>
					))}
				</ul>
			) : null}
		</>
	)
}

const LINE_FIELD = cn(FIELD, "h-(--touch-target) pointer-fine:h-9")

function TitleAndServings({
	draft,
	doubted,
	set,
}: {
	draft: ImportDraft
	doubted: Record<string, unknown>
	set(patch: Partial<ImportDraft>): void
}) {
	const ids = { title: useId(), servings: useId(), hint: useId() }
	return (
		<div className="grid grid-cols-[1fr_6rem] gap-sm">
			<span id={ids.hint} hidden>
				{DOUBT_HINT}
			</span>
			<label htmlFor={ids.title} className="flex flex-col gap-xs">
				<span className="px-xs text-group-label text-label-secondary">Title</span>
				<input
					id={ids.title}
					value={draft.title}
					onChange={(event) => set({ title: event.target.value })}
					aria-describedby={"title" in doubted ? ids.hint : undefined}
					className={cn(LINE_FIELD, "title" in doubted && DOUBTED)}
				/>
			</label>
			<label htmlFor={ids.servings} className="flex flex-col gap-xs">
				<span className="px-xs text-group-label text-label-secondary">Serves</span>
				<input
					id={ids.servings}
					type="number"
					inputMode="numeric"
					min={1}
					max={100}
					value={draft.servings ?? ""}
					onChange={(event) => {
						const value = Number.parseInt(event.target.value, 10)
						set({ servings: Number.isFinite(value) && value > 0 ? Math.min(100, value) : null })
					}}
					aria-describedby={"servings" in doubted ? ids.hint : undefined}
					className={cn(LINE_FIELD, "servings" in doubted && DOUBTED)}
				/>
			</label>
		</div>
	)
}

/** The draft, whether it changed, and Save (runs `save_import`, then closes). */
function useReviewDraft({ review, onClose, onSaved }: ReviewEditorProps) {
	const initial = useMemo(() => draftFromExtraction(review.extracted), [review.extracted])
	const [draft, setDraft] = useState<ImportDraft>(initial)
	const save = useRunAction("save_import")
	const problem = draftProblem(draft)
	const onSave = async () => {
		if (problem || save.pending) return
		const ingredients = keptLines(draft.ingredients)
		const steps = keptLines(draft.steps)
		const result = await save.run({
			jobId: review.jobId,
			title: draft.title.trim(),
			...(draft.servings ? { servings: draft.servings } : {}),
			ingredients: ingredients.map((line) => line.text),
			ingredientOrigins: ingredients.map((line) => line.from),
			steps: steps.map((line) => line.text),
			stepOrigins: steps.map((line) => line.from),
		})
		if (!result.ok) return
		const data = (result.data ?? {}) as { recipeId?: string; slug?: string | null }
		if (data.recipeId) onSaved?.({ recipeId: data.recipeId, slug: data.slug ?? null })
		onClose()
	}
	return {
		draft,
		set: (patch: Partial<ImportDraft>) => setDraft((current) => ({ ...current, ...patch })),
		edited: JSON.stringify(draft) !== JSON.stringify(initial),
		problem,
		saving: save.pending,
		onSave,
	}
}

export function ReviewEditor(props: ReviewEditorProps) {
	const { review, onClose } = props
	const { draft, set, edited, problem, saving, onSave } = useReviewDraft(props)
	const [confirming, setConfirming] = useState(false)
	const requestClose = () => (edited ? setConfirming(true) : onClose())
	useEffect(() => {
		const guard = props.closeGuard
		if (!guard) return
		guard.current = () => {
			if (edited) setConfirming(true)
			return !edited
		}
		return () => {
			guard.current = null
		}
	}, [props.closeGuard, edited])
	const extraction = review.extracted
	const doubts = doubtfulRows(extraction)
	const issues = reviewIssues({ extraction, gaps: review.gaps, readiness: review.readiness })
	return (
		<div className="flex min-h-0 flex-col gap-lg">
			<header className="sticky top-0 z-10 -mx-lg grid grid-cols-[1fr_auto_1fr] items-center gap-sm bg-background px-lg pb-sm">
				<Button variant="quiet" size="sm" className="justify-self-start" onClick={requestClose}>
					Close
				</Button>
				<h2 className="text-row-title text-label-primary">Review recipe</h2>
				<Button
					variant="affirmative"
					size="sm"
					className="justify-self-end"
					disabled={Boolean(problem) || saving}
					title={problem ?? undefined}
					onClick={() => void onSave()}
				>
					Save
				</Button>
			</header>
			<Provenance url={review.url} readiness={review.readiness} issues={issues} />
			<TitleAndServings draft={draft} doubted={extraction.confidence?.fields ?? {}} set={set} />
			<ReviewLines
				label="Ingredients"
				noun="Ingredient"
				lines={draft.ingredients}
				doubted={doubts.ingredients}
				onChange={(ingredients) => set({ ingredients })}
			/>
			<ReviewLines
				label="Steps"
				noun="Step"
				multiline
				lines={draft.steps}
				doubted={doubts.steps}
				onChange={(steps) => set({ steps })}
			/>
			<p className="px-xs pb-lg text-caption text-label-secondary">
				Fields we're less sure about are marked: worth a check. Empty rows are dropped when you
				save.
			</p>
			<ConfirmDialog
				open={confirming}
				onOpenChange={setConfirming}
				title="Discard your edits?"
				description="Your changes are lost. The import stays in Imports, ready to review."
				confirmLabel="Discard edits"
				onConfirm={onClose}
			/>
		</div>
	)
}
