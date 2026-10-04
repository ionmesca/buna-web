// The Read page's props, apart from the component so its parts can share them without a cycle.
import type { ReadPlan } from "./read-actions"

export interface ReadBack {
	label: string
	href: string
	go(): void
}

export interface ReadPageProps {
	/** The route's `$recipeId`: a recipe id, or a slug from a heybuna.com link. */
	recipe: string
	/** A full page, or the detail pane beside a list (desktop, 1000 px and wider). */
	layout?: "page" | "pane"
	/** The row that was tapped, so the page opens on its title and picture while the rest loads. */
	seed?: { title: string; imageUrl?: string }
	/** The plan meal this page was opened from. */
	plan?: ReadPlan
	/** The serves stepper, when the route keeps it in the URL. */
	servings?: number
	onServingsChange?(servings: number): void
	/** Where back goes: the room's name ("Library", "Plan"), its address, and going there. */
	back?: ReadBack
	/** Close the pane; also after the recipe leaves (archived, removed from the plan). */
	onClose?(): void
	/** Add to plan, when the host can show the when-picker. */
	onAddToPlan?(): void
	/** Swap, when the host can show the meal's alternatives to choose from (Plan's swap drawer). */
	onSwap?(): void
	/** The clock for "last cooked" (tests pin it). */
	now?: number
}
