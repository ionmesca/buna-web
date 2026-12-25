// The review's draft: the person's edits over the extraction, whether anything changed, and Save.
// Save runs `save_import` for the household the review opened in, then closes; after a switch to
// another household elsewhere it refuses in words instead and keeps every edit.
import { type RefObject, useEffect, useRef, useState } from "react"
import { useRunAction } from "@/actions"
import { useOnItsWay } from "@/backend"
import type { ImportReview } from "../reads"
import { draftFromExtraction, draftProblem, type Extraction, keptLines } from "../review"
import type { DraftLine, ImportDraft } from "../types"
import { householdField, useOpenedHousehold } from "./opened-household"

export interface ReviewDraftOptions {
	review: Omit<ImportReview, "extracted"> & { extracted: Extraction }
	session: ReviewSession
	onClose(): void
	onSaved?(saved: { recipeId: string; slug: string | null }): void
}

/** A line while it is edited: its key holds its place as others come and go. */
export type ReviewLine = DraftLine & { key: string }

export interface ReviewDraft extends ImportDraft {
	ingredients: ReviewLine[]
	steps: ReviewLine[]
}

type KeptDraft = RefObject<{ initial: ReviewDraft; draft: ReviewDraft } | null>

let counter = 0
const keyed = (line: DraftLine): ReviewLine => ({ ...line, key: `line-${++counter}` })
export const blankLine = () => keyed({ text: "", from: null })

function draftOf(extraction: Extraction): ReviewDraft {
	const draft = draftFromExtraction(extraction)
	return { ...draft, ingredients: draft.ingredients.map(keyed), steps: draft.steps.map(keyed) }
}

/** One review, held outside its sheet: the household it opened in, the edits, and a save on its way
 *  outlast the sheet's change of shape (a phone turned on its side). */
export function useReviewSession() {
	const household = useOpenedHousehold()
	const save = useRunAction("save_import")
	const [refusal, setRefusal] = useState<string | null>(null)
	const kept: KeptDraft = useRef(null)
	// What the review last showed.
	const shown = useRef<ImportReview | null>(null)
	// From Save until the backend refuses: the job may turn "saved" under the editor.
	const saving = useRef(false)
	return { household, save, refusal, setRefusal, kept, shown, saving }
}
export type ReviewSession = ReturnType<typeof useReviewSession>

const movedLine = ({ from, to }: { from: string; to: string }) =>
	`You switched to ${to} in another tab, so this wasn't saved. Switch back to ${from} to save it.`

export function useReviewDraft(options: ReviewDraftOptions) {
	const { review, session, onClose, onSaved } = options
	const { household, save, refusal, setRefusal, kept, saving } = session
	// Taken once: every live answer brings the same extraction as a new object, and is not an edit.
	const [initial] = useState(() => kept.current?.initial ?? draftOf(review.extracted))
	const [draft, setDraft] = useState<ReviewDraft>(kept.current?.draft ?? initial)
	useEffect(() => {
		kept.current = { initial, draft }
	}, [kept, initial, draft])
	const onItsWay = useOnItsWay(save.pending)
	const problem = draftProblem(draft)
	const onSave = async () => {
		if (problem || save.pending) return
		if (household.moved) return setRefusal(movedLine(household.moved))
		setRefusal(null)
		const ingredients = keptLines(draft.ingredients)
		const steps = keptLines(draft.steps)
		saving.current = true
		const input = {
			jobId: review.jobId,
			...householdField(household),
			title: draft.title.trim(),
			...(draft.servings ? { servings: draft.servings } : {}),
			ingredients: ingredients.map((line) => line.text),
			ingredientOrigins: ingredients.map((line) => line.from),
			steps: steps.map((line) => line.text),
			stepOrigins: steps.map((line) => line.from),
		}
		const result = await save.run(input, { failureShown: "inline" })
		if (!result.ok) {
			setRefusal(result.message)
			saving.current = false
			return
		}
		const data = (result.data ?? {}) as { recipeId?: string; slug?: string | null }
		if (data.recipeId) onSaved?.({ recipeId: data.recipeId, slug: data.slug ?? null })
		onClose()
	}
	return {
		draft,
		set: (patch: Partial<ReviewDraft>) => setDraft((current) => ({ ...current, ...patch })),
		edited: JSON.stringify(draft) !== JSON.stringify(initial),
		problem,
		refusal,
		saving: save.pending,
		onItsWay,
		onSave,
	}
}
