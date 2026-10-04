// A section's named bulk actions, opened by its ring (native ShoppingView sectionActionSections).
// The ring is a door, never a mutation. Every verb resolves the section by id against the list as
// it stands at the moment of the tap. Remove all items steps to a confirm that counts what it takes
// live and explains what stays; a section with nothing of its own to remove is not offered it.
import { useState } from "react"
import { useRunAction, useRunner } from "@/actions"
import { Icon, type IconName } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import {
	Drawer,
	DrawerContent,
	DrawerDescription,
	DrawerHeader,
	DrawerSection,
	DrawerTitle,
} from "@/design-system/primitives/drawer"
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

function Row({
	label,
	icon,
	destructive,
	onClick,
}: {
	label: string
	icon?: IconName
	destructive?: boolean
	onClick(): void
}) {
	return (
		<Button variant="row" className={destructive ? "text-error-ink" : undefined} onClick={onClick}>
			{label}
			{icon ? (
				<Icon name={icon} className={destructive ? "text-error-ink" : "text-label-secondary"} />
			) : null}
		</Button>
	)
}

function useSectionVerbs(section: Section | undefined, close: () => void) {
	const check = useRunAction("check_shopping_items")
	const clear = useRunAction("clear_checked_items")
	const remove = useRunAction("remove_shopping_items")
	const recipe = useRunAction("open_recipe")
	const act = (fn: () => void) => () => {
		close()
		fn()
	}
	return {
		viewRecipe: act(() => section && void recipe.run({ recipeId: section.id })),
		markAll: act(() => section && void check.run({ itemIds: section.itemIds, checked: true })),
		uncheckAll: act(() => section && void check.run({ itemIds: section.itemIds, checked: false })),
		clearChecked: act(() => section && void clear.run({ itemIds: section.checkedIds })),
		removeAll: act(() => section && void remove.run({ itemIds: section.removableIds })),
	}
}

function ActionsStep({
	section,
	isRecipe,
	verbs,
	onRemoveAll,
}: {
	section: Section
	isRecipe: boolean
	verbs: ReturnType<typeof useSectionVerbs>
	onRemoveAll(): void
}) {
	return (
		<>
			<DrawerSection>
				{isRecipe ? <Row label="View recipe" icon="bookOpen" onClick={verbs.viewRecipe} /> : null}
				<Row label="Mark all checked" icon="done" onClick={verbs.markAll} />
				{section.done > 0 ? (
					<>
						<Row label="Uncheck all" icon="circle" onClick={verbs.uncheckAll} />
						<Row label="Clear checked" icon="archive" onClick={verbs.clearChecked} />
					</>
				) : null}
				{section.removableIds.length > 0 ? (
					<Row label="Remove all items" icon="delete" destructive onClick={onRemoveAll} />
				) : null}
			</DrawerSection>
			{section.removableIds.length === 0 ? (
				<p className="px-lg text-footnote text-label-secondary">{NOTHING_TO_REMOVE}</p>
			) : null}
		</>
	)
}

export function SectionDrawer({
	open,
	target,
	lines,
	grouping,
	onClose,
}: {
	open: boolean
	target: SectionRef | null
	lines: Grocery[]
	/** The grouping on screen now. If it changed under the drawer (someone regrouped the list), the
	 *  section it opened on is gone and its verbs with it, as native invalidates its sheet. */
	grouping: Grouping
	onClose(): void
}) {
	const [step, setStep] = useState<"actions" | "remove">("actions")
	const section =
		target && target.grouping === grouping
			? findSection(lines, target.grouping, target.id)
			: undefined
	const verbs = useSectionVerbs(section, onClose)
	const title = step === "remove" ? "Remove all items" : (section?.title ?? target?.title ?? "")
	// open_recipe belongs to the Read page (S6); until the catalogue carries it, the verb stays away
	// rather than closing the drawer and going nowhere.
	const canOpenRecipe = useRunner().registry.get("open_recipe") !== undefined
	const isRecipe = section && canOpenRecipe ? opensRecipe(section) : false
	const copy = section ? removeAllCopy(section) : { button: null, note: GONE }
	return (
		<Drawer
			open={open}
			onOpenChange={(next) => !next && onClose()}
			onOpenChangeComplete={(next) => !next && setStep("actions")}
			desktop="popover"
		>
			<DrawerContent>
				<DrawerHeader>
					<DrawerTitle>{title}</DrawerTitle>
					{step === "remove" && copy.button && copy.note ? (
						<DrawerDescription>{copy.note}</DrawerDescription>
					) : null}
				</DrawerHeader>
				{!section ? (
					<>
						<DrawerSection>
							<Row label="Close" onClick={onClose} />
						</DrawerSection>
						<p className="px-lg text-footnote text-label-secondary">{GONE}</p>
					</>
				) : step === "actions" ? (
					<ActionsStep
						section={section}
						isRecipe={isRecipe}
						verbs={verbs}
						onRemoveAll={() => setStep("remove")}
					/>
				) : (
					<>
						<DrawerSection>
							{copy.button ? (
								<>
									<Row label={copy.button} icon="delete" destructive onClick={verbs.removeAll} />
									<Row label="Cancel" onClick={onClose} />
								</>
							) : (
								<Row label="Close" onClick={onClose} />
							)}
						</DrawerSection>
						{copy.button ? null : (
							<p className="px-lg text-footnote text-label-secondary">{copy.note}</p>
						)}
					</>
				)}
			</DrawerContent>
		</Drawer>
	)
}
