// Edit recipe (native RecipeEditView): a full-screen cover over the recipe, opened from the Read
// page's ⋯ menu and the import note's Edit. Title and serves, ingredients (name, amount, note),
// steps and tips; Save sends only what changed (draft.ts) and goes back to the recipe, with Undo on
// the acknowledgement. Cancel, Escape, Back or a link with edits asks "Discard changes?" first;
// untouched, nothing asks. Loading, missing, archived and failed reads say so, with a way out.
import { useBlocker } from "@tanstack/react-router"
import { type KeyboardEvent, useId, useRef, useState } from "react"
import { useRunAction } from "@/actions"
import { cn } from "@/design-system/cn"
import { Icon } from "@/design-system/icons/Icon"
import { type RecipeEditSource, useRecipeEditSource } from "../data"
import { draftFrom, draftProblem, MAX_SERVINGS, type RecipeDraft, recipePatch } from "../draft"
import { COLUMN, DiscardDialog, EditStates, Header, PAGE } from "./EditChrome"
import { IngredientRows } from "./EditIngredients"
import { LineRows } from "./EditLines"
import { FIELD_ROW, FIELD_TEXT, Section } from "./EditSection"
import { ServingsStepper } from "./Stepper"
import { StepNumber } from "./Steps"

export interface EditScreenProps {
	/** The route's `$recipeId`: an id, or a slug. */
	recipeId: string
	/** Back to the recipe (after Save, Cancel or a discard). */
	onClose(): void
}

/** The title, then the serves (native's Recipe section). Serves steps, and still takes a typed count. */
export function TitleAndServes({
	draft,
	problem,
	set,
}: {
	draft: RecipeDraft
	problem?: string
	set(patch: Partial<RecipeDraft>): void
}) {
	const id = useId()
	const untitled = draft.title.trim() === ""
	const count = Number.parseInt(draft.servings, 10) || 0
	return (
		<Section label="Recipe" problem={problem}>
			<div className={FIELD_ROW}>
				<input
					aria-label="Title"
					placeholder="Recipe title"
					aria-invalid={untitled || undefined}
					value={draft.title}
					onChange={(event) => set({ title: event.target.value })}
					className={cn(FIELD_TEXT, "min-h-13 px-lg text-row-title")}
				/>
			</div>
			<div className="flex min-h-13 items-center justify-between gap-md border-divider border-t-(length:--hairline) px-lg py-xs">
				<label htmlFor={id} className="text-body text-label-primary">
					Serves
				</label>
				<ServingsStepper
					fewer={count > 1}
					more={count < MAX_SERVINGS}
					onStep={(delta) => set({ servings: String(count + delta) })}
					className="has-[input:focus-visible]:shadow-[inset_0_0_0_1.5px_var(--color-label-secondary)] has-aria-invalid:shadow-[inset_0_0_0_1.5px_var(--color-status-error)]"
				>
					<input
						id={id}
						type="number"
						inputMode="numeric"
						min={1}
						max={MAX_SERVINGS}
						aria-invalid={(problem !== undefined && !untitled) || undefined}
						value={draft.servings}
						onChange={(event) => set({ servings: event.target.value })}
						className="w-10 bg-transparent text-center text-subtitle-strong text-label-primary tabular outline-hidden [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
					/>
				</ServingsStepper>
			</div>
		</Section>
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
				<TitleAndServes draft={draft} problem={problem} set={set} />
				<IngredientRows
					rows={draft.ingredients}
					source={seed.source.ingredients}
					onChange={(ingredients) => set({ ingredients })}
				/>
				<LineRows
					label="Steps"
					noun="Step"
					mark={(index) => <StepNumber>{index + 1}</StepNumber>}
					rows={draft.steps}
					onChange={(steps) => set({ steps })}
				/>
				<LineRows
					label="Good to know"
					noun="Tip"
					mark={() => <Icon name="aiMark" size="sm" className="text-label-secondary" />}
					rows={draft.tips}
					onChange={(tips) => set({ tips })}
				/>
				<p className="px-lg text-caption text-label-secondary">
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

export function RecipeEditor({ recipeId, onClose }: EditScreenProps) {
	const loaded = useRecipeEditSource(recipeId)
	if (loaded.status === "ready" && loaded.data && !loaded.data.archived)
		return <Editor source={loaded.data} onClose={onClose} />
	return <EditStates loaded={loaded} onClose={onClose} />
}
