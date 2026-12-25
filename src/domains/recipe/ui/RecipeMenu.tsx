// The one recipe menu, drawn (native RecipeMenu + RecipeReadView.actionSections): the rows from
// `recipeMenuItems`, in native order, as a bottom drawer on the phone and an anchored menu on the
// desktop. One domain reads unlabelled; a plan meal's verbs and the recipe's get their headers.
// A row whose action no package has registered yet, or whose sheet this host cannot open, is left
// out rather than offered dead. Archive asks first, in native words; Remove from plan follows the
// Plan and takes effect at once, its Undo on the toast.
import { type ReactElement, useState } from "react"
import { useRunner } from "@/actions"
import { AdaptiveMenu } from "@/design-system/components/AdaptiveMenu"
import { ConfirmDialog } from "@/design-system/components/ConfirmDialog"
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

export interface RecipeMenuProps {
	context: RecipeMenuContext
	trigger: ReactElement
	/** What this host can open; rows for anything else are left out. */
	onOpen?: Partial<Record<Opens, () => void>>
	/** The page is gone after this write (archived, removed from the plan): go back. */
	onLeave?: () => void
	/** The recipe's name, the phone sheet's title. */
	title: string
}

type Asking = { item: RecipeMenuItem; copy: typeof ARCHIVE }

function useMenuRows({ context, onOpen }: Pick<RecipeMenuProps, "context" | "onOpen">) {
	const runner = useRunner()
	const rows = recipeMenuItems(context).filter((item) =>
		item.opens
			? Boolean(onOpen?.[item.opens])
			: Boolean(item.action && runner.registry.get(item.action)),
	)
	const sections = (["meal", "recipe"] as const)
		.map((section) => ({ section, rows: rows.filter((row) => row.section === section) }))
		.filter((group) => group.rows.length > 0)
	return { runner, sections, labelled: sections.length > 1 }
}

export function RecipeMenu(props: RecipeMenuProps) {
	const { trigger, title, onOpen, onLeave } = props
	const { runner, sections, labelled } = useMenuRows(props)
	const [asking, setAsking] = useState<Asking | null>(null)

	const run = async (item: RecipeMenuItem) => {
		if (!item.action) return
		const result = await runner.run(item.action, item.input, { source: "pointer" })
		if (result.ok && (item.key === "archive" || item.key === "remove-from-plan")) onLeave?.()
	}
	const choose = (item: RecipeMenuItem) => {
		if (item.opens) return onOpen?.[item.opens]?.()
		if (item.key === "archive") return setAsking({ item, copy: ARCHIVE })
		void run(item)
	}

	// Archiving removes the card this question belongs to: it finishes closing after the card has gone.
	const confirm = (
		<Outlive open={asking !== null}>
			<HoldOpen value={asking}>
				{({ item, copy }) => (
					<ConfirmDialog
						open
						onOpenChange={(open) => !open && setAsking(null)}
						title={copy.title}
						description={copy.message}
						confirmLabel={copy.confirmLabel}
						tone={copy.tone}
						onConfirm={() => void run(item)}
					/>
				)}
			</HoldOpen>
		</Outlive>
	)

	if (sections.length === 0) return null
	return (
		<>
			<AdaptiveMenu
				label="Recipe actions"
				title={title}
				trigger={trigger}
				align="end"
				sections={sections.map(({ section, rows }) => ({
					label: labelled ? MENU_SECTIONS[section] : undefined,
					rows: rows.map((item) => ({
						key: item.key,
						label: item.label,
						icon: item.icon as IconName,
						destructive: item.destructive,
						// "In Want to Try" is on; "Add to Want to Try" is an act like the others.
						selected: item.selected || undefined,
						onSelect: () => choose(item),
					})),
				}))}
			/>
			{confirm}
		</>
	)
}
