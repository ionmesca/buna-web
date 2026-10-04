// The Pantry tab (native ShoppingView pantryList + PantryRow): Staples, then Usually have, each with
// its total and no ring (an inventory, not a task list). A row is chip, name and aisle; its verbs
// (re-grade, Remove) live behind it, opened by a click, Enter or a right-click. Writes are optimistic
// and acknowledged; Remove offers Undo.
import { useRunAction } from "@/actions"
import { cn } from "@/design-system/cn"
import { Icon } from "@/design-system/icons/Icon"
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuIcon,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@/design-system/primitives/dropdown-menu"
import type { PantryEntry } from "../data"
import { pantryGroups } from "../pantry/rules"
import { AISLES } from "../rules"
import { IngredientChip } from "./GroceryRow"

const AISLE_LABEL = new Map(AISLES.map((aisle) => [aisle.id, aisle.label]))

function PantryRow({ item }: { item: PantryEntry }) {
	const update = useRunAction("update_pantry_item")
	const remove = useRunAction("remove_pantry_item")
	const staple = item.confidence === "staple"
	const aisle = AISLE_LABEL.get(item.aisle) ?? "Other"
	return (
		<DropdownMenu>
			<DropdownMenuTrigger
				aria-label={`${item.name}, ${aisle}`}
				className={cn(
					"flex min-h-15 w-full cursor-pointer items-center gap-row-gap px-xl py-sm text-left outline-offset-[-2px] desktop:min-h-(--list-row-height) desktop:py-xs",
					"transition-[background-color] duration-(--dur-hover) ease-out hover:bg-fill-hover active:bg-fill-press active:duration-0 data-popup-open:bg-muted",
				)}
				onContextMenu={(event) => {
					event.preventDefault()
					event.currentTarget.click()
				}}
			>
				<IngredientChip aisle={item.aisle} imageUrl={item.imageUrl} />
				<span className="flex min-w-0 flex-col">
					<span className="truncate text-row-title text-label-primary">{item.name}</span>
					<span className="truncate text-subtitle text-label-secondary">{aisle}</span>
				</span>
			</DropdownMenuTrigger>
			<DropdownMenuContent align="start" alignOffset={16}>
				<DropdownMenuItem
					onClick={() =>
						void update.run({
							itemId: item.id,
							patch: { confidence: staple ? "usual" : "staple" },
						})
					}
				>
					{staple ? "Move to Usually have" : "Mark as staple"}
					<DropdownMenuIcon>
						<Icon name={staple ? "arrowDownCircle" : "star"} />
					</DropdownMenuIcon>
				</DropdownMenuItem>
				<DropdownMenuItem
					variant="destructive"
					onClick={() => void remove.run({ itemId: item.id })}
				>
					Remove
					<DropdownMenuIcon>
						<Icon name="delete" />
					</DropdownMenuIcon>
				</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	)
}

export function PantryList({ items }: { items: PantryEntry[] }) {
	return (
		<div className="flex flex-col pb-xl">
			{pantryGroups(items).map((group, index) => (
				<section
					key={group.id}
					aria-labelledby={`pantry-${group.id}`}
					className={cn(index > 0 && "mt-lg border-t border-divider")}
				>
					<div className="flex items-baseline gap-sm px-xl pt-md pb-sm desktop:sticky desktop:top-(--header-height) desktop:z-[1] desktop:bg-bg-band">
						<h2 id={`pantry-${group.id}`} className="text-subtitle-strong text-label-primary">
							{group.title}
						</h2>
						<span className="text-caption text-label-secondary tabular">{group.items.length}</span>
					</div>
					<ul>
						{group.items.map((item) => (
							<li key={item.id}>
								<PantryRow item={item} />
							</li>
						))}
					</ul>
				</section>
			))}
		</div>
	)
}
