// Edit recipe (native RecipeEditView): a full-screen cover over the recipe, opened from the Read
// page's ⋯ menu and the import note's Edit. Title and serves, ingredients (name, amount, note),
// steps and tips; Save sends only what changed (draft.ts) and goes back to the recipe, with Undo on
// the acknowledgement. Cancel, Escape, Back or a link with edits asks "Discard changes?" first;
// untouched, nothing asks. Loading, missing, archived and failed reads say so, with a way out.
import { useBlocker } from "@tanstack/react-router"
import { type KeyboardEvent, useId, useRef, useState } from "react"
import { useRunAction } from "@/actions"
import { cn } from "@/design-system/cn"
import { FIELD } from "@/design-system/primitives/input"
import { type RecipeEditSource, useRecipeEditSource } from "../data"
import { draftFrom, draftProblem, type RecipeDraft, recipePatch } from "../draft"
import { COLUMN, DiscardDialog, EditStates, Header, PAGE } from "./EditChrome"
import { IngredientRows, LineRows } from "./EditRows"

export interface EditScreenProps {
	/** The route's `$recipeId`: an id, or a slug. */
	recipeId: string
	/** Back to the recipe (after Save, Cancel or a discard). */
	onClose(): void
}

function TitleAndServes({
	draft,
	set,
}: {
	draft: RecipeDraft
	set(patch: Partial<RecipeDraft>): void
}) {
	const ids = { title: useId(), servings: useId() }
	const field = cn(FIELD, "h-(--touch-target) pointer-fine:h-9")
	return (
		<div className="grid grid-cols-[1fr_6rem] gap-sm">
			<label htmlFor={ids.title} className="flex flex-col gap-xs">
				<span className="px-xs text-group-label text-label-secondary">Title</span>
				<input
					id={ids.title}
					value={draft.title}
					placeholder="Recipe title"
					onChange={(event) => set({ title: event.target.value })}
					className={field}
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
					value={draft.servings}
					onChange={(event) => set({ servings: event.target.value })}
					className={field}
				/>
			</label>
		</div>
	)
}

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

function Editor({ source, onClose }: { source: RecipeEditSource; onClose(): void }) {
	// Seeded once: a live update while the person edits never rewrites what they typed.
	const [seed] = useState(() => ({ source, draft: draftFrom(source) }))
	const [draft, setDraft] = useState(seed.draft)
	const [asking, setAsking] = useState(false)
	const save = useRunAction("update_recipe")
	const patch = recipePatch(seed.source, draft)
	const problem = draftProblem(draft)
	const { leaving, blocker } = useLeaveGuard(patch !== null)
	const set = (change: Partial<RecipeDraft>) => setDraft((current) => ({ ...current, ...change }))
	const leave = () => {
		leaving.current = true
		onClose()
	}
	const cancel = () => (patch ? setAsking(true) : leave())
	const onSave = async () => {
		if (!patch || problem || save.pending) return
		const result = await save.run(patch)
		if (result.ok) leave()
	}
	const blocked = blocker.status === "blocked"
	const onKeyDown = (event: KeyboardEvent) => {
		// The discard question handles its own Escape (it bubbles here through the portal).
		if (event.key !== "Escape" || event.defaultPrevented || asking || blocked) return
		event.preventDefault()
		cancel()
	}
	return (
		// biome-ignore lint/a11y/noStaticElementInteractions: Escape anywhere in the editor is Cancel.
		<div className={PAGE} onKeyDown={onKeyDown}>
			<div className={COLUMN}>
				<Header
					onCancel={cancel}
					save={{
						onSave: () => void onSave(),
						disabled: !patch || Boolean(problem) || save.pending,
						title: problem,
					}}
				/>
				{problem ? (
					<p role="status" className="px-xs text-subtitle text-label-secondary">
						{problem}
					</p>
				) : null}
				<TitleAndServes draft={draft} set={set} />
				<IngredientRows rows={draft.ingredients} onChange={(ingredients) => set({ ingredients })} />
				<LineRows
					label="Steps"
					noun="Step"
					numbered
					rows={draft.steps}
					onChange={(steps) => set({ steps })}
				/>
				<LineRows
					label="Good to know"
					noun="Tip"
					rows={draft.tips}
					onChange={(tips) => set({ tips })}
				/>
				<p className="px-xs text-caption text-label-secondary">
					Photo changes come later. Empty rows are dropped when you save.
				</p>
			</div>
			<DiscardDialog
				open={asking || blocked}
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

export default function EditScreen({ recipeId, onClose }: EditScreenProps) {
	const loaded = useRecipeEditSource(recipeId)
	if (loaded.status === "ready" && loaded.data && !loaded.data.archived)
		return <Editor source={loaded.data} onClose={onClose} />
	return <EditStates loaded={loaded} onClose={onClose} />
}
