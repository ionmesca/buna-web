// The one recipe menu, drawn (native RecipeMenu + RecipeReadView.actionSections): the rows from
// `recipeMenuItems`, in native order, as a bottom drawer on the phone and an anchored menu on the
// desktop. One domain reads unlabelled; a plan meal's verbs and the recipe's get their headers.
// A row whose action no package has registered yet, or whose sheet this host cannot open, is left
// out rather than offered dead. Archive asks first, in native words; Remove from plan follows the
// Plan and takes effect at once, its Undo on the toast.
import { type ReactElement, useState } from "react"
import { useRunner } from "@/actions"
import { ConfirmDialog } from "@/design-system/components/ConfirmDialog"
import { Icon, type IconName } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import {
	Drawer,
	DrawerClose,
	DrawerContent,
	DrawerDescription,
	DrawerFooter,
	DrawerHeader,
	DrawerSection,
	DrawerTitle,
	DrawerTrigger,
} from "@/design-system/primitives/drawer"
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuIcon,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/design-system/primitives/dropdown-menu"
import {
	MENU_SECTIONS,
	type RecipeMenuContext,
	type RecipeMenuItem,
	recipeMenuItems,
} from "../menu"

type Opens = NonNullable<RecipeMenuItem["opens"]>

export interface RecipeMenuProps {
	context: RecipeMenuContext
	desktop: boolean
	trigger: ReactElement
	/** What this host can open; rows for anything else are left out. */
	onOpen?: Partial<Record<Opens, () => void>>
	/** The page is gone after this write (archived, removed from the plan): go back. */
	onLeave?: () => void
	/** The recipe's name, for the phone sheet's head when it opens over a card or row (which it
	 *  covers); a Read page shows its own title and leaves it out. */
	title?: string
}

const ARCHIVE = {
	title: "Archive this recipe?",
	message: "It moves to your archive. You can restore it from there.",
	confirmLabel: "Archive",
	tone: "affirmative" as const,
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
	const { desktop, trigger, onOpen, onLeave } = props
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

	const confirm = asking ? (
		<ConfirmDialog
			open
			onOpenChange={(open) => !open && setAsking(null)}
			title={asking.copy.title}
			description={asking.copy.message}
			confirmLabel={asking.copy.confirmLabel}
			tone={asking.copy.tone}
			onConfirm={() => void run(asking.item)}
		/>
	) : null

	if (sections.length === 0) return null
	const Rows = desktop ? DesktopMenu : PhoneMenu
	return (
		<>
			<Rows
				trigger={trigger}
				sections={sections}
				labelled={labelled}
				choose={choose}
				title={props.title}
			/>
			{confirm}
		</>
	)
}

type Group = { section: "meal" | "recipe"; rows: RecipeMenuItem[] }
interface RowsProps {
	trigger: ReactElement
	sections: Group[]
	labelled: boolean
	choose(item: RecipeMenuItem): void
	title?: string
}

function DesktopMenu({ trigger, sections, labelled, choose }: RowsProps) {
	return (
		<DropdownMenu>
			<DropdownMenuTrigger render={trigger} />
			<DropdownMenuContent align="end" className="w-64">
				{sections.map((group, index) => (
					<DropdownMenuGroup key={group.section}>
						{index > 0 ? <DropdownMenuSeparator /> : null}
						{labelled ? (
							<DropdownMenuLabel>{MENU_SECTIONS[group.section]}</DropdownMenuLabel>
						) : null}
						{group.rows.map((item) => (
							<DropdownMenuItem
								key={item.key}
								variant={item.destructive ? "destructive" : "default"}
								onClick={() => choose(item)}
							>
								{item.label}
								<DropdownMenuIcon>
									<Icon name={item.icon as IconName} active={item.selected} />
								</DropdownMenuIcon>
							</DropdownMenuItem>
						))}
					</DropdownMenuGroup>
				))}
			</DropdownMenuContent>
		</DropdownMenu>
	)
}

function PhoneMenu({ trigger, sections, labelled, choose, title }: RowsProps) {
	return (
		<Drawer>
			<DrawerTrigger render={trigger} />
			<DrawerContent>
				<DrawerHeader>
					<DrawerTitle className="sr-only">Recipe actions</DrawerTitle>
					{title ? (
						<DrawerDescription className="truncate text-subtitle-strong text-label-primary">
							{title}
						</DrawerDescription>
					) : null}
				</DrawerHeader>
				{sections.map((group) => (
					<section
						key={group.section}
						aria-label={MENU_SECTIONS[group.section]}
						className="flex flex-col gap-sm"
					>
						{labelled ? (
							<h3 className="px-lg text-subtitle-strong text-label-secondary">
								{MENU_SECTIONS[group.section]}
							</h3>
						) : null}
						<DrawerSection>
							{group.rows.map((item) => (
								<DrawerClose
									key={item.key}
									render={
										<Button
											variant="row"
											className={item.destructive ? "text-error-ink" : undefined}
											aria-pressed={item.selected}
											onClick={() => choose(item)}
										/>
									}
								>
									{item.label}
									<span className={item.destructive ? undefined : "text-label-secondary"}>
										<Icon name={item.icon as IconName} active={item.selected} size="lg" />
									</span>
								</DrawerClose>
							))}
						</DrawerSection>
					</section>
				))}
				<DrawerFooter />
			</DrawerContent>
		</Drawer>
	)
}
