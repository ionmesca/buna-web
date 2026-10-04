// The Pantry tab (native ShoppingView pantryList + PantryRow): Staples, then Usually have, each with
// its total and no ring (an inventory, not a task list). A row is chip, name and aisle; its verbs
// (re-grade, Remove) live behind it, opened by a click, Enter or a right-click. Writes are optimistic
// and acknowledged; Remove offers Undo. On the phone a row is native's two lines (name over aisle).
// On the desktop it is the prototype's one line, like Groceries beside it: the aisle in a trailing
// column, then a quiet ⋯ in the 44 px lane the check ring uses there, which says the row opens a
// menu; the menu drops from that end, and the band's count stands over the aisle column.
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
import type { Frame } from "./Controls"
import { BAND, bandRules, IngredientChip, LANE_END } from "./GroceryRow"

const AISLE_LABEL = new Map(AISLES.map((aisle) => [aisle.id, aisle.label]))

function PantryMenu({ item }: { item: PantryEntry }) {
	const update = useRunAction("update_pantry_item")
	const remove = useRunAction("remove_pantry_item")
	const staple = item.confidence === "staple"
	return (
		<>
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
			<DropdownMenuItem variant="destructive" onClick={() => void remove.run({ itemId: item.id })}>
				Remove
				<DropdownMenuIcon>
					<Icon name="delete" />
				</DropdownMenuIcon>
			</DropdownMenuItem>
		</>
	)
}

function PantryRow({ item, frame }: { item: PantryEntry; frame: Frame }) {
	const aisle = AISLE_LABEL.get(item.aisle) ?? "Other"
	const desktop = frame === "desktop"
	return (
		<DropdownMenu>
			<DropdownMenuTrigger
				aria-label={`${item.name}, ${aisle}`}
				className={cn(
					"flex min-h-15 w-full cursor-pointer items-center gap-row-gap px-xl py-sm text-left outline-offset-[-2px]",
					"desktop:min-h-(--list-row-height) desktop:py-0",
					LANE_END,
					"transition-[background-color] duration-(--dur-hover) ease-out hover:bg-fill-hover active:bg-fill-press active:duration-0 data-popup-open:bg-muted",
				)}
				onContextMenu={(event) => {
					event.preventDefault()
					event.currentTarget.click()
				}}
			>
				<IngredientChip aisle={item.aisle} imageUrl={item.imageUrl} />
				<span className="flex min-w-0 flex-col desktop:contents">
					<span className="truncate text-row-title text-label-primary">{item.name}</span>
					<span className="truncate text-subtitle text-label-secondary desktop:ml-auto desktop:shrink-0 desktop:pr-xs desktop:pl-md">
						{aisle}
					</span>
				</span>
				<span
					aria-hidden="true"
					className="hidden size-(--touch-target) shrink-0 place-items-center text-label-secondary desktop:-ml-row-gap desktop:grid"
				>
					<Icon name="more" size="sm" />
				</span>
			</DropdownMenuTrigger>
			{/* Desktop: the menu's end sits just inside the ⋯ lane, clear of the window's 16 px
			    collision margin (closer, and it flips to the row's far start). */}
			<DropdownMenuContent align={desktop ? "end" : "start"} alignOffset={desktop ? 20 : 16}>
				<PantryMenu item={item} />
			</DropdownMenuContent>
		</DropdownMenu>
	)
}

export function PantryList({ items, frame }: { items: PantryEntry[]; frame: Frame }) {
	return (
		<div className="flex flex-col pb-xl">
			{pantryGroups(items).map((group, index) => (
				<section
					key={group.id}
					aria-labelledby={`pantry-${group.id}`}
					className={cn(
						index > 0 && "mt-lg border-t border-divider desktop:mt-0 desktop:border-t-0",
					)}
				>
					<div
						className={cn(
							"flex items-baseline gap-sm px-xl pt-md pb-sm",
							BAND,
							LANE_END,
							bandRules(index),
						)}
					>
						<h2 id={`pantry-${group.id}`} className="text-subtitle-strong text-label-primary">
							{group.title}
						</h2>
						{/* Beside the title on the phone (native); over the aisle column on the desktop (the lane
						    spacer takes back the band's gap, as the ⋯ lane does in a row). */}
						<span className="text-caption text-label-secondary tabular desktop:ml-auto desktop:pr-xs desktop:text-subtitle">
							{group.items.length}
						</span>
						<span
							aria-hidden="true"
							className="hidden w-(--touch-target) shrink-0 desktop:-ml-sm desktop:block"
						/>
					</div>
					<ul>
						{group.items.map((item) => (
							<li key={item.id}>
								<PantryRow item={item} frame={frame} />
							</li>
						))}
					</ul>
				</section>
			))}
		</div>
	)
}
