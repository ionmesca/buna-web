// Edit recipe (native RecipeEditView): a full-screen cover over the recipe, opened from the Read
// page's ⋯ menu and the import note's Edit. Title and serves, ingredients (name, amount, note),
// steps and tips; Save sends only what changed (draft.ts) and goes back to the recipe, with Undo on
// the acknowledgement. Cancel, Escape, Back or a link with edits asks "Discard changes?" first;
// untouched, nothing asks. Loading, missing, archived and failed reads say so, with a way out.
import { useBlocker } from "@tanstack/react-router"
import { type KeyboardEvent, useEffect, useRef, useState } from "react"
import { useRunAction } from "@/actions"
import { useOnItsWay } from "@/backend"
import { LineRows } from "@/design-system/components/LineRows"
import { StepNumber } from "@/design-system/components/StepNumber"
import { TitleAndServes } from "@/design-system/components/TitleAndServes"
import { Icon } from "@/design-system/icons/Icon"
import { type RecipeEditSource, useRecipeEditSource } from "../data"
import {
	draftFrom,
	draftProblem,
	isUnnamed,
	MAX_SERVINGS,
	type RecipeDraft,
	recipePatch,
	rowKey,
} from "../draft"
import { COLUMN, DiscardDialog, EditStates, Header, PAGE } from "./EditChrome"
import { IngredientRows } from "./EditIngredients"

export interface EditScreenProps {
	/** The route's `$recipeId`: an id, or a slug. */
	recipeId: string
	/** Back to the recipe (after Save, Cancel or a discard). */
	onClose(): void
}

const blankLine = () => ({ key: rowKey(), text: "" })

/** Leaving with edits asks first: Back and links through the router, closing the tab through the browser. */
function useLeaveGuard(dirty: boolean) {
	const leaving = useRef(false)
	const edited = useRef(dirty)
	edited.current = dirty
	const blocker = useBlocker({
		shouldBlockFn: () => edited.current && !leaving.current,
		enableBeforeUnload: () => edited.current && !leaving.current,
		withResolver: true,
	})
	return { leaving, blocker }
}

/** What can be edited: title and serves, ingredients, steps, tips. */
function Cards({
	draft,
	problem,
	source,
	set,
}: {
	draft: RecipeDraft
	problem?: string
	source: RecipeEditSource
	set(change: Partial<RecipeDraft>): void
}) {
	return (
		<>
			<TitleAndServes
				title={draft.title}
				servings={draft.servings}
				max={MAX_SERVINGS}
				problem={problem}
				onTitle={(title) => set({ title })}
				onServings={(servings) => set({ servings })}
			/>
			<IngredientRows
				rows={draft.ingredients}
				source={source.ingredients}
				onChange={(ingredients) => set({ ingredients })}
			/>
			<LineRows
				label="Steps"
				noun="Step"
				mark={(index) => <StepNumber>{index + 1}</StepNumber>}
				rows={draft.steps}
				blank={blankLine}
				onChange={(steps) => set({ steps })}
			/>
			<LineRows
				label="Good to know"
				noun="Tip"
				mark={() => <Icon name="aiMark" size="sm" className="text-label-secondary" />}
				rows={draft.tips}
				blank={blankLine}
				onChange={(tips) => set({ tips })}
			/>
		</>
	)
}

/** To the first ingredient still without a name: its row is marked, and Save waits for it. */
function toUnnamed(page: HTMLElement | null) {
	const name = page?.querySelector<HTMLElement>("li [aria-invalid]")
	name?.scrollIntoView({ block: "center" })
	name?.focus({ preventScroll: true })
}

function Editor({ source, onClose }: { source: RecipeEditSource; onClose(): void }) {
	// Seeded once: a live update while the person edits never rewrites what they typed.
	const [seed] = useState(() => ({ source, draft: draftFrom(source) }))
	const [draft, setDraft] = useState(seed.draft)
	const [asking, setAsking] = useState(false)
	const page = useRef<HTMLDivElement>(null)
	const save = useRunAction("update_recipe")
	const onItsWay = useOnItsWay(save.pending)
	const patch = recipePatch(seed.source, draft)
	const problem = draftProblem(draft)
	const { leaving, blocker } = useLeaveGuard(patch !== null)
	const set = (change: Partial<RecipeDraft>) => setDraft((current) => ({ ...current, ...change }))
	const leave = () => {
		leaving.current = true
		onClose()
	}
	// A save on its way can't be taken back, so there is nothing to discard until it has answered.
	const cancel = () => {
		if (onItsWay) return
		if (patch) setAsking(true)
		else leave()
	}
	const onSave = async () => {
		if (!patch || problem || save.pending) return
		if (draft.ingredients.some(isUnnamed)) return toUnnamed(page.current)
		const result = await save.run(patch)
		if (result.ok) leave()
	}
	const blocked = blocker.status === "blocked"
	useEffect(() => {
		if (blocked && onItsWay) blocker.reset?.()
	}, [blocked, onItsWay, blocker])
	const onKeyDown = (event: KeyboardEvent) => {
		// The discard question handles its own Escape (it bubbles here through the portal).
		if (event.key !== "Escape" || event.defaultPrevented || asking || blocked) return
		event.preventDefault()
		cancel()
	}
	return (
		// biome-ignore lint/a11y/noStaticElementInteractions: Escape anywhere in the editor is Cancel.
		<div ref={page} className={PAGE} onKeyDown={onKeyDown}>
			<div className={COLUMN}>
				<Header
					onCancel={cancel}
					busy={onItsWay}
					save={{
						onSave: () => void onSave(),
						disabled: !patch || Boolean(problem) || save.pending,
						title: problem,
					}}
				/>
				<Cards draft={draft} problem={problem} source={seed.source} set={set} />
			</div>
			<DiscardDialog
				open={asking || (blocked && !onItsWay)}
				onStay={() => {
					setAsking(false)
					if (blocked) blocker.reset?.()
				}}
				onDiscard={() => {
					leaving.current = true
					if (blocked) blocker.proceed?.()
					else leave()
				}}
			/>
		</div>
	)
}

export function RecipeEditor({ recipeId, onClose }: EditScreenProps) {
	const loaded = useRecipeEditSource(recipeId)
	if (loaded.status === "ready" && loaded.data && !loaded.data.archived)
		return <Editor source={loaded.data} onClose={onClose} />
	return <EditStates loaded={loaded} onClose={onClose} />
}
