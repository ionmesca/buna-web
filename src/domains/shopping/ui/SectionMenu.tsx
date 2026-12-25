// A section's named bulk actions, opened by its ring (native ShoppingView sectionActionSections).
// The ring is a door, never a mutation. Every verb resolves the section by id against the list as
// it stands at the moment of the tap. Remove all items hands over to a confirm that counts what it
// takes live and explains what stays; a section with nothing of its own to remove is not offered it.
import { useState } from "react"
import { useRunAction, useRunner } from "@/actions"
import { AdaptiveMenu, type MenuRow } from "@/design-system/components/AdaptiveMenu"
import { ConfirmDialog } from "@/design-system/components/ConfirmDialog"
import { useClosedWhenHidden } from "@/design-system/when-hidden"
import {
	findSection,
	type Grocery,
	type Grouping,
	NOTHING_TO_REMOVE,
	removeAllCopy,
	type Section,
} from "../rules"

export interface SectionRef {
	grouping: Grouping
	id: string
	title: string
}

const GONE = "This section isn't on your list any more."

/** A By recipe section the ledger names (a real recipe id), not "Added by you" or a meal title. */
const opensRecipe = (section: Section) =>
	section.grouping === "recipe" &&
	section.rows.some((row) =>
		row.line.sources?.some((s) => s.origin.kind === "recipe" && s.origin.id === section.id),
	)

function useSectionVerbs(section: Section | undefined) {
	const check = useRunAction("check_shopping_items")
	const clear = useRunAction("clear_checked_items")
	const remove = useRunAction("remove_shopping_items")
	const recipe = useRunAction("open_recipe")
	const ids = section?.itemIds ?? []
	return {
		viewRecipe: () => section && void recipe.run({ recipeId: section.id }),
		markAll: () => void check.run({ itemIds: ids, checked: true }),
		uncheckAll: () => void check.run({ itemIds: ids, checked: false }),
		clearChecked: () => section && void clear.run({ itemIds: section.checkedIds }),
		removeAll: () => section && void remove.run({ itemIds: section.removableIds }),
	}
}

export function SectionMenu({
	open,
	target,
	lines,
	grouping,
	onClose,
}: {
	open: boolean
	target: SectionRef | null
	lines: Grocery[]
	/** The grouping on screen now. If it changed under the menu (someone regrouped the list), the
	 *  section it opened on is gone and its verbs with it, as native invalidates its sheet. */
	grouping: Grouping
	onClose(): void
}) {
	const [removing, setRemoving] = useState(false)
	useClosedWhenHidden(setRemoving)
	const section =
		target && target.grouping === grouping
			? findSection(lines, target.grouping, target.id)
			: undefined
	const verbs = useSectionVerbs(section)
	// open_recipe belongs to the Read page (S6); until the catalogue carries it, the verb stays away
	// rather than closing the menu and going nowhere.
	const canOpenRecipe = useRunner().registry.get("open_recipe") !== undefined
	const rows: MenuRow[] = []
	if (section) {
		if (canOpenRecipe && opensRecipe(section))
			rows.push({ label: "View recipe", icon: "bookOpen", onSelect: verbs.viewRecipe })
		rows.push({ label: "Mark all checked", icon: "done", onSelect: verbs.markAll })
		if (section.done > 0)
			rows.push(
				{ label: "Uncheck all", icon: "circle", onSelect: verbs.uncheckAll },
				{ label: "Clear checked", icon: "archive", onSelect: verbs.clearChecked },
			)
		if (section.removableIds.length > 0)
			rows.push({
				label: "Remove all items",
				icon: "delete",
				destructive: true,
				onSelect: () => setRemoving(true),
			})
	} else rows.push({ label: "Close", onSelect: onClose })
	const note = !section ? GONE : section.removableIds.length === 0 ? NOTHING_TO_REMOVE : undefined
	// Counted live: the list can change while the question stands. With nothing left, it says why.
	const copy = section ? removeAllCopy(section) : { button: null, note: GONE }
	return (
		<>
			<AdaptiveMenu
				label={section?.title ?? target?.title ?? ""}
				open={open}
				onOpenChange={(next) => !next && onClose()}
				align="end"
				sections={[{ rows, note }]}
			/>
			<ConfirmDialog
				open={removing}
				onOpenChange={setRemoving}
				title="Remove all items?"
				description={copy.note ?? undefined}
				{...(copy.button
					? { confirmLabel: copy.button, onConfirm: verbs.removeAll }
					: { confirmLabel: "Close", tone: "affirmative", dismiss: "close", onConfirm: () => {} })}
			/>
		</>
	)
}
