// The review editor (native ImportReviewView, contract import-review.md): the last look at a
// machine extraction before it joins the Library, in the recipe editor's own cards. Title, servings,
// ingredient lines and steps are editable; the source is credited; what the extraction doubted is
// marked. Save runs `save_import` for the household the review opened in; Close, Escape and Back ask
// first only when there are edits to lose, and never touch the import itself.
import { resolveHref } from "@/backend"
import { cn } from "@/design-system/cn"
import { ConfirmDialog } from "@/design-system/components/ConfirmDialog"
import { LEAD } from "@/design-system/components/EditorCard"
import { IngredientThumb } from "@/design-system/components/IngredientThumb"
import { LineRows } from "@/design-system/components/LineRows"
import { StepNumber } from "@/design-system/components/StepNumber"
import { TitleAndServes } from "@/design-system/components/TitleAndServes"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import { doubtfulRows, keptLines, reviewIssues } from "../review"
import { shortLabel } from "../rules"
import type { ImportIssue } from "../types"
import { blankLine, type ReviewDraftOptions, useReviewDraft } from "./review-draft"
import { type CloseGuard, type LeaveGuard, useDiscardGuards } from "./review-guards"

const DOUBT_HINT = "Buna is less sure about this"

export interface ReviewEditorProps extends ReviewDraftOptions {
	closeGuard?: CloseGuard
	leaveGuard?: LeaveGuard
}

export type { CloseGuard, LeaveGuard } from "./review-guards"

const ROW = "flex min-h-13 w-full items-center gap-md px-lg py-sm text-left"

/** Where it came from: the original, one tap away. */
function SourceRow({ url }: { url: string }) {
	const link = resolveHref(url)
	const words = (
		<>
			<span className={LEAD}>
				<Icon name="link" size="md" className="text-label-secondary" />
			</span>
			<span className="flex min-w-0 flex-1 flex-col gap-px">
				<span className="text-caption text-label-secondary">Imported from</span>
				<span className="truncate text-body text-label-primary">{shortLabel(url)}</span>
			</span>
		</>
	)
	if (link.kind !== "external") return <p className={ROW}>{words}</p>
	return (
		<a
			href={link.href}
			rel={link.rel}
			target={link.target}
			className={cn(ROW, "press-row rounded-t-card outline-offset-[-2px]")}
		>
			{words}
			<Icon name="arrowUpRight" size="sm" className="text-label-secondary" />
		</a>
	)
}

/** The source, then how ready it is and what is worth a look before saving. */
function Provenance(props: { url?: string; readiness?: string; issues: ImportIssue[] }) {
	const { url, readiness, issues } = props
	const ready = readiness === "cook_ready"
	return (
		<div className="card-surface [&>*+*]:border-divider [&>*+*]:border-t-(length:--hairline)">
			{url ? <SourceRow url={url} /> : null}
			<div className={cn(ROW, "items-start")}>
				<span className={cn(LEAD, "h-lh text-body")}>
					<Icon
						name={ready ? "verified" : "warning"}
						size="md"
						className={ready ? "text-affirmative-ink" : "text-warning-ink"}
					/>
				</span>
				<div className="flex min-w-0 flex-1 flex-col gap-xs">
					<p className="text-body text-label-primary">
						{ready ? "Cook details verified" : "Cook details need review"}
					</p>
					{issues.length > 0 ? (
						<ul className="flex flex-col gap-xs text-subtitle text-label-secondary">
							{issues.map((issue) => (
								<li key={issue.code}>{issue.message}</li>
							))}
						</ul>
					) : null}
				</div>
			</div>
		</div>
	)
}

/** As the recipe editor's bar: solid ground up to the sheet's edge, and rows that dissolve under it.
 *  Until the recipe is here it can only be closed. */
export function ReviewHeader({
	onClose,
	save,
	refusal,
}: {
	onClose(): void
	save?: { onSave(): void; disabled: boolean; title?: string }
	/** Why Save did not go through: under the button just pressed, wherever the page is scrolled. */
	refusal?: string | null
}) {
	return (
		<header className="sticky -top-xs z-10 -mt-xs grid grid-cols-[1fr_auto_1fr] items-center gap-sm bg-background pt-xs pb-sm desktop:-top-lg desktop:-mt-lg desktop:pt-lg">
			<Button variant="quiet" size="sm" className="-ml-md justify-self-start" onClick={onClose}>
				Close
			</Button>
			<h2 className="text-row-title text-label-primary">Review recipe</h2>
			{save ? (
				<Button
					variant="ordinary"
					size="sm"
					className="justify-self-end disabled:bg-transparent disabled:text-placeholder disabled:opacity-100"
					disabled={save.disabled}
					title={save.title}
					onClick={save.onSave}
				>
					Save
				</Button>
			) : null}
			{refusal ? (
				<p role="alert" className="col-span-full px-lg text-subtitle text-error-ink text-pretty">
					{refusal}
				</p>
			) : null}
			<div aria-hidden className="edge-fade-top absolute inset-x-0 top-full h-xl" />
		</header>
	)
}

const MAX_SERVINGS = 100

/** The typed count; anything that is not one is no count, which the import keeps as absent. */
const countOf = (typed: string) => {
	const value = Number.parseInt(typed, 10)
	return Number.isFinite(value) && value > 0 ? Math.min(MAX_SERVINGS, value) : null
}

export function ReviewEditor(props: ReviewEditorProps) {
	const { review, onClose } = props
	const { draft, set, edited, problem, refusal, saving, onItsWay, onSave } = useReviewDraft(props)
	const { requestClose, question } = useDiscardGuards({
		edited,
		busy: onItsWay,
		onClose,
		closeGuard: props.closeGuard,
		leaveGuard: props.leaveGuard,
	})
	const extraction = review.extracted
	const doubts = doubtfulRows(extraction)
	const issues = reviewIssues({ extraction, gaps: review.gaps, readiness: review.readiness })
	const doubted = extraction.confidence?.fields ?? {}
	const untitled = draft.title.trim() === ""
	const noIngredients = keptLines(draft.ingredients).length === 0
	return (
		<div className="flex min-h-0 flex-col gap-xl">
			<ReviewHeader
				onClose={requestClose}
				save={{
					onSave: () => void onSave(),
					disabled: Boolean(problem) || saving,
					title: problem ?? undefined,
				}}
				refusal={refusal}
			/>
			<Provenance url={review.url} readiness={review.readiness} issues={issues} />
			<TitleAndServes
				title={draft.title}
				servings={draft.servings === null ? "" : String(draft.servings)}
				max={MAX_SERVINGS}
				problem={untitled ? (problem ?? undefined) : undefined}
				doubt={{ title: "title" in doubted, servings: "servings" in doubted, why: DOUBT_HINT }}
				onTitle={(title) => set({ title })}
				onServings={(typed) => set({ servings: countOf(typed) })}
			/>
			<LineRows
				label="Ingredients"
				type="text-body"
				noun="Ingredient"
				mark={() => <IngredientThumb size={34} />}
				rows={draft.ingredients}
				problem={!untitled && noIngredients ? (problem ?? undefined) : undefined}
				blank={blankLine}
				doubt={{ of: ({ from }) => from !== null && doubts.ingredients.has(from), why: DOUBT_HINT }}
				onChange={(ingredients) => set({ ingredients })}
			/>
			<div className="pb-lg">
				<LineRows
					label="Steps"
					noun="Step"
					mark={(index) => <StepNumber>{index + 1}</StepNumber>}
					rows={draft.steps}
					problem={!untitled && !noIngredients ? (problem ?? undefined) : undefined}
					blank={blankLine}
					doubt={{ of: ({ from }) => from !== null && doubts.steps.has(from), why: DOUBT_HINT }}
					onChange={(steps) => set({ steps })}
				/>
			</div>
			<ConfirmDialog
				{...question}
				title="Discard changes?"
				description="Your edits won't be saved. The import stays ready to review."
				confirmLabel="Discard changes"
			/>
		</div>
	)
}
