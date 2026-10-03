// The recipe menu (S6 owns; interface stub by P0.3): one list of entries for a recipe wherever it
// shows (a Plan row, a Library card, the Read page), each entry an action the runner runs by name.

export interface RecipeMenuContext {
	recipeId: string
	from: "plan" | "library" | "read"
	/** Present when the recipe is a dish in a planned meal. */
	slotId?: string
	dishId?: string
}

export interface RecipeMenuItem {
	/** The action to run (`set_slot_status`, `delete_recipe`, …). */
	action: string
	label: string
	input: Record<string, unknown>
	/** Shown apart, in the destructive style. */
	destructive?: boolean
}

export function recipeMenuItems(_context: RecipeMenuContext): RecipeMenuItem[] {
	return []
}
