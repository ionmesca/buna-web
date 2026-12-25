// The one recipe menu, drawn (native RecipeMenu + RecipeReadView.actionSections): the rows from
// `recipeMenuItems`, in native order. Two doors to the same rows: the ⋯ button (a bottom drawer on
// the phone, an anchored menu on the desktop), and a right-click or a long press on a recipe in a
// list, which opens there. One domain reads unlabelled; a plan meal's verbs and the recipe's get
// their headers. A row whose action no package has registered yet, or whose sheet this host cannot
// open, is left out rather than offered dead. Archive asks first, in native words; Remove from plan
// follows the Plan and takes effect at once, its Undo on the toast.
import { type ReactElement, type ReactNode, useState } from "react"
import { useRunner } from "@/actions"
import { AdaptiveMenu, type MenuSection } from "@/design-system/components/AdaptiveMenu"
import { ConfirmDialog } from "@/design-system/components/ConfirmDialog"
import { PointerMenu } from "@/design-system/components/PointerMenu"
import type { IconName } from "@/design-system/icons/Icon"
import { HoldOpen, Outlive } from "@/design-system/presence"
import {
	ARCHIVE_CONFIRM as ARCHIVE,
	MENU_SECTIONS,
	type RecipeMenuContext,
	type RecipeMenuItem,
	recipeMenuItems,
} from "../menu"

type Opens = NonNullable<RecipeMenuItem["opens"]>

/** Which recipe the menu speaks for, where it opens, and what its host can do. */
export interface RecipeMenuTarget {
	context: RecipeMenuContext
	/** What this host can open; rows for anything else are left out. */
	onOpen?: Partial<Record<Opens, () => void>>
	/** The page is gone after this write (archived, removed from the plan): go back. */
	onLeave?: () => void
}

export interface RecipeMenuProps extends RecipeMenuTarget {
	trigger: ReactElement
	/** The recipe's name, the phone sheet's title. */
	title: string
}

type Asking = { item: RecipeMenuItem; target: RecipeMenuTarget }

function useRecipeMenu() {
	const runner = useRunner()
	const [asking, setAsking] = useState<Asking | null>(null)

	const run = async ({ item, target }: Asking) => {
		if (!item.action) return
		const result = await runner.run(item.action, item.input, { source: "pointer" })
		if (result.ok && (item.key === "archive" || item.key === "remove-from-plan")) target.onLeave?.()
	}
	const choose = (item: RecipeMenuItem, target: RecipeMenuTarget) => {
		if (item.opens) return target.onOpen?.[item.opens]?.()
		if (item.key === "archive") return setAsking({ item, target })
		void run({ item, target })
	}
	const sectionsOf = (target: RecipeMenuTarget): MenuSection[] => {
		const rows = recipeMenuItems(target.context).filter((item) =>
			item.opens
				? Boolean(target.onOpen?.[item.opens])
				: Boolean(item.action && runner.registry.get(item.action)),
		)
		const groups = (["meal", "recipe"] as const)
			.map((section) => ({ section, rows: rows.filter((row) => row.section === section) }))
			.filter((group) => group.rows.length > 0)
		return groups.map((group) => ({
			label: groups.length > 1 ? MENU_SECTIONS[group.section] : undefined,
			rows: group.rows.map((item) => ({
				key: item.key,
				label: item.label,
				icon: item.icon as IconName,
				destructive: item.destructive,
				// "In Want to Try" is on; "Add to Want to Try" is an act like the others.
				selected: item.selected || undefined,
				onSelect: () => choose(item, target),
			})),
		}))
	}
	// Archiving removes the card this question belongs to: it finishes closing after the card has gone.
	const question = (
		<Outlive open={asking !== null}>
			<HoldOpen value={asking}>
				{(shown) => (
					<ConfirmDialog
						open
						onOpenChange={(open) => !open && setAsking(null)}
						title={ARCHIVE.title}
						description={ARCHIVE.message}
						confirmLabel={ARCHIVE.confirmLabel}
						tone={ARCHIVE.tone}
						onConfirm={() => void run(shown)}
					/>
				)}
			</HoldOpen>
		</Outlive>
	)
	return { sectionsOf, question }
}

export function RecipeMenu({ trigger, title, ...target }: RecipeMenuProps) {
	const { sectionsOf, question } = useRecipeMenu()
	const sections = sectionsOf(target)
	if (sections.length === 0) return null
	return (
		<>
			<AdaptiveMenu
				label="Recipe actions"
				title={title}
				trigger={trigger}
				align="end"
				sections={sections}
			/>
			{question}
		</>
	)
}

/** A list of recipes, each under a `data-menu-for` with its id: one menu for all of them, on a
 *  right-click or a long press. */
export function RecipeMenuArea({
	targetOf,
	children,
}: {
	targetOf(recipeId: string): RecipeMenuTarget | undefined
	children: ReactNode
}) {
	const { sectionsOf, question } = useRecipeMenu()
	return (
		<>
			<PointerMenu
				sectionsFor={(id) => {
					const target = targetOf(id)
					return target ? sectionsOf(target) : []
				}}
			>
				{children}
			</PointerMenu>
			{question}
		</>
	)
}
