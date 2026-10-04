// The ⋯ on a Library card or row: the recipe's verbs in one menu. Each entry runs its action through
// the runner (the acknowledgement and Undo come from there); "Add to collection" opens the picker.
import { useRunner } from "@/actions"
import { cn } from "@/design-system/cn"
import { Icon } from "@/design-system/icons/Icon"
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuIcon,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@/design-system/primitives/dropdown-menu"
import { type LibraryMenuContext, libraryMenu } from "./recipe-menu"

export interface RecipeMenuProps extends LibraryMenuContext {
	title: string
	/** "photo": a dark scrim circle over the card's photo; "row": a quiet glyph in a list row. */
	on?: "photo" | "row"
	onPickCollections(recipeId: string): void
}

const TRIGGER = {
	photo: cn(
		"relative grid size-8 place-items-center rounded-full bg-scrim-photo text-ink-on-solid",
		"before:absolute before:-inset-1.5 before:content-['']",
	),
	row: "grid size-(--touch-target) place-items-center rounded-full text-label-secondary [@media(hover:hover)]:hover:bg-fill-hover pointer-fine:size-8",
}

export function RecipeMenu({
	title,
	on = "photo",
	onPickCollections,
	...context
}: RecipeMenuProps) {
	const runner = useRunner()
	const entries = libraryMenu(context)
	return (
		<DropdownMenu>
			<DropdownMenuTrigger aria-label={`Recipe actions, ${title}`} className={TRIGGER[on]}>
				<Icon name="more" />
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end">
				{entries.map((entry) => (
					<DropdownMenuItem
						key={entry.key}
						variant={entry.destructive ? "destructive" : "default"}
						onClick={() => {
							if (entry.opens === "collections") onPickCollections(context.recipeId)
							else if (entry.action)
								void runner.run(entry.action, entry.input, { source: "pointer" })
						}}
					>
						{entry.label}
						<DropdownMenuIcon>
							<Icon name={entry.icon} active={entry.selected} />
						</DropdownMenuIcon>
					</DropdownMenuItem>
				))}
			</DropdownMenuContent>
		</DropdownMenu>
	)
}
