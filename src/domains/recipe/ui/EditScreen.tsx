// Edit recipe (native RecipeEditView): a full-screen cover over the recipe, opened from the Read
// page's ⋯ menu and the import note's Edit; and New recipe, the same editor on a blank one. Title and serves, ingredients (name, amount, note),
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
	type RecipePatch,
	recipePatch,
	rowKey,
} from "../draft"
import { COLUMN, DiscardDialog, EditStates, Header, PAGE } from "./EditChrome"
import { IngredientRows } from "./EditIngredients"

export interface EditScreenProps {
	/** The route's `$recipeId`: an id, or a slug. None: a new recipe. */
	recipeId?: string
	/** Back to the recipe (after Save, Cancel or a discard). A new one's id comes along once saved. */
	onClose(saved?: string): void
}

const blankLine = () => ({ key: rowKey(), text: "" })
/** A new recipe opens with a row to write in, in each part every recipe has. */
const blankDraft = (): RecipeDraft => ({
	title: "",
	servings: String(BLANK.servings),
	ingredients: [{ key: rowKey(), name: "", amount: "", note: "" }],
	steps: [blankLine()],
	tips: [],
})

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

/** Two servings unless they say: what a household cooks for before it chooses. */
const BLANK: RecipeEditSource = {
	id: "",
	title: "",
	servings: 2,
	archived: false,
	ingredients: [],
	steps: [],
	tips: [],
}

const seedDraft = (source: RecipeEditSource, isNew: boolean) =>
	isNew ? blankDraft() : draftFrom(source)

/** Save for this editor: only what changed, or the whole of a new recipe. Answers its id then. */
function useSaveRecipe(isNew: boolean) {
	const update = useRunAction("update_recipe")
	const create = useRunAction("create_recipe")
	const save = async (patch: RecipePatch) => {
		if (!isNew) return { ok: (await update.run(patch)).ok }
		const { id: _none, ...fields } = patch
		const result = await create.run({
			servings: BLANK.servings,
			ingredients: [],
			steps: [],
			...fields,
		})
		const data = (result.ok ? result.data : undefined) as { recipeId?: string } | undefined
		return { ok: result.ok, saved: data?.recipeId }
	}
	return { save, pending: update.pending || create.pending }
}

function Editor({
	source,
	isNew = false,
	onClose,
}: {
	source: RecipeEditSource
	isNew?: boolean
	onClose(saved?: string): void
}) {
	// Seeded once: a live update while the person edits never rewrites what they typed.
	const [seed] = useState(() => ({ source, draft: seedDraft(source, isNew) }))
	const [draft, setDraft] = useState(seed.draft)
	const [asking, setAsking] = useState(false)
	const page = useRef<HTMLDivElement>(null)
	const { save, pending } = useSaveRecipe(isNew)
	const onItsWay = useOnItsWay(pending)
	const patch = recipePatch(seed.source, draft)
	// A new recipe has no title yet; that is only worth saying once there is something to save.
	const problem = isNew && !patch ? undefined : draftProblem(draft)
	const { leaving, blocker } = useLeaveGuard(patch !== null)
	const set = (change: Partial<RecipeDraft>) => setDraft((current) => ({ ...current, ...change }))
	const leave = (saved?: string) => {
		leaving.current = true
		onClose(saved)
	}
	// A save on its way can't be taken back, so there is nothing to discard until it has answered.
	const cancel = () => {
		if (onItsWay) return
		if (patch) setAsking(true)
		else leave()
	}
	const onSave = async () => {
		// Saved already, and only waiting for the next page: a second press would write it again.
		if (!patch || problem || pending || leaving.current) return
		if (draft.ingredients.some(isUnnamed)) return toUnnamed(page.current)
		const { ok, saved } = await save(patch)
		// Left meanwhile (a save that waited for the connection): it stays where the person is now.
		if (ok && !leaving.current) leave(saved)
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
					title={isNew ? "New recipe" : undefined}
					onCancel={cancel}
					busy={onItsWay}
					save={{
						onSave: () => void onSave(),
						disabled: !patch || Boolean(problem) || pending,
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
	if (recipeId === undefined) return <Editor source={BLANK} isNew onClose={onClose} />
	return <StoredRecipe recipeId={recipeId} onClose={onClose} />
}

function StoredRecipe({ recipeId, onClose }: { recipeId: string; onClose(): void }) {
	const loaded = useRecipeEditSource(recipeId)
	if (loaded.status === "ready" && loaded.data && !loaded.data.archived)
		return <Editor source={loaded.data} onClose={onClose} />
	return <EditStates loaded={loaded} onClose={onClose} />
}
