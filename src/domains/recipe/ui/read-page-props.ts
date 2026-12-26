// The Read page's props, apart from the component so its parts can share them without a cycle.
import type { ReactNode } from "react"
import type { ReadPlan } from "./read-actions"

export interface ReadBack {
	label: string
	href: string
	go(): void
}

/** The Library's part of the recipe menu, handed over by the host (Recipe cannot import the
 *  Library, which reads Recipe): the household's Want to Try for this recipe, and its collection
 *  picker (opened by `pickCollections`, drawn by the page as `picker`). Without it the menu leaves
 *  those rows out rather than offering them dead. */
export interface ReadFiling {
	trial?(recipeId: string): { collectionId: string; filed: boolean } | undefined
	pickCollections?(recipe: { id: string; title: string }): void
	picker?: ReactNode
	/** Closes the picker. The page calls it when it leaves or shows another recipe, since the
	 *  picker's state lives with the host and would otherwise reopen over the next recipe. */
	dismiss?(): void
}

export interface ReadPageProps {
	/** The route's `$recipeId`: a recipe id, or a slug from a heybuna.com link. */
	recipe: string
	/** A full page, or the detail pane beside a list (desktop, 1000 px and wider). */
	layout?: "page" | "pane"
	/** The row that was tapped, so the page opens on its title and picture while the rest loads;
	 *  with its recipe's id, C (Cook) and the + doors already act on it then. */
	seed?: { title: string; imageUrl?: string; drawn?: boolean; recipeId?: string }
	/** The plan meal this page was opened from. */
	plan?: ReadPlan
	/** The serves stepper, when the route keeps it in the URL. */
	servings?: number
	onServingsChange?(servings: number): void
	/** Where back goes: the room's name ("Library", "Plan"), its address, and going there. */
	back?: ReadBack
	/** Close the pane; also after the recipe leaves (archived, removed from the plan). */
	onClose?(): void
	/** Swap, when the host can show the meal's alternatives to choose from (Plan's swap drawer). */
	onSwap?(): void
	/** Want to Try and Add to collection, when the host carries the Library's (its card menu's). */
	filing?: ReadFiling
	/** The clock for "last time" (tests pin it). */
	now?: number
}
