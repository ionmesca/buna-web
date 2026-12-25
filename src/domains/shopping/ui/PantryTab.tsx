// The Pantry tab (native ShoppingView pantryList + PantryRow): Staples, then Usually have, each with
// its total and no ring (an inventory, not a task list). A row is chip, name and aisle; its verbs
// (re-grade, Remove) live behind it, opened by a click, Enter or a right-click. Writes are optimistic
// and acknowledged; Remove offers Undo. On the phone a row is native's two lines (name over aisle).
// On the desktop it is the prototype's one line, like Groceries beside it: the aisle in a trailing
// column, then a quiet ⋯ in the 44 px lane the check ring uses there, which says the row opens a
// menu; the menu drops from that end, and the band's count stands over the aisle column.
import type { ReactNode } from "react"
import { useRunAction } from "@/actions"
import { cn } from "@/design-system/cn"
import { AdaptiveMenu, type MenuRow } from "@/design-system/components/AdaptiveMenu"
import { ChangeHighlight } from "@/design-system/components/ChangeHighlight"
import { IngredientThumb } from "@/design-system/components/IngredientThumb"
import { ListMotion, listItem } from "@/design-system/components/ListMotion"
import { PointerMenu } from "@/design-system/components/PointerMenu"
import { RollingCount } from "@/design-system/components/RollingCount"
import { SwipeRow } from "@/design-system/components/SwipeRow"
import { Icon } from "@/design-system/icons/Icon"
import { READING } from "@/design-system/layout"
import { useJustChanged } from "@/lib/just-changed"
import type { PantryEntry } from "../data"
import { pantryGroups } from "../pantry/rules"
import { AISLES } from "../rules"
import { BAND, FACE, IN_BAND, IN_WASH, ROW_WASH } from "./GroceryRow"

const AISLE_LABEL = new Map(AISLES.map((aisle) => [aisle.id, aisle.label]))

type Verbs = { rows: MenuRow[]; onRemove(): unknown }

/** What can be done with a line: its menu's rows, and Remove for the swipe. */
function usePantryVerbs(): (item: PantryEntry) => Verbs {
	const update = useRunAction("update_pantry_item")
	const remove = useRunAction("remove_pantry_item")
	return (item) => {
		const staple = item.confidence === "staple"
		const onRemove = () => remove.run({ itemId: item.id })
		const rows: MenuRow[] = [
			{
				label: staple ? "Move to Usually have" : "Mark as staple",
				icon: staple ? "arrowDownCircle" : "star",
				onSelect: () =>
					void update.run({ itemId: item.id, patch: { confidence: staple ? "usual" : "staple" } }),
			},
			{
				label: "Remove",
				icon: "delete",
				destructive: true,
				onSelect: onRemove,
			},
		]
		return { rows, onRemove }
	}
}

function PantryRow({
	item,
	verbs: { rows, onRemove },
	sameAisle,
}: {
	item: PantryEntry
	verbs: Verbs
	/** Every row of the group says the same aisle: the desktop leaves the column out. */
	sameAisle: boolean
}) {
	const aisle = AISLE_LABEL.get(item.aisle) ?? "Other"
	return (
		<SwipeRow action={{ label: "Remove", icon: "delete", onAction: onRemove }}>
			{/* Buna just changed this line: it lights for a moment. */}
			<ChangeHighlight changedAt={useJustChanged(item.id)} className={READING}>
				<AdaptiveMenu
					label={item.name}
					sections={[{ rows }]}
					// Desktop: the menu's end sits just inside the ⋯ lane, clear of the window's 16 px collision
					// margin (closer, and it flips to the row's far start).
					align="end"
					alignOffset={20}
					trigger={
						<button
							type="button"
							aria-label={`${item.name}, ${aisle}`}
							data-menu-for={item.id}
							className={cn(
								"press-row flex min-h-15 w-full items-center gap-row-gap px-xl py-sm text-left outline-offset-[-2px]",
								"desktop:min-h-(--list-row-height) desktop:py-0",
								ROW_WASH,
								IN_WASH,
								"desktop:w-[calc(100%-2*var(--spacing-sm))]",
								"data-popup-open:bg-muted data-menu-open:bg-muted",
							)}
						>
							<IngredientThumb {...FACE} category={item.aisle} imageUrl={item.imageUrl} />
							<span className="flex min-w-0 flex-col desktop:contents">
								<span className="truncate text-row-title text-label-primary">{item.name}</span>
								<span
									className={cn(
										"truncate text-subtitle text-label-secondary desktop:ml-auto desktop:shrink-0 desktop:pr-xs desktop:pl-md",
										sameAisle && "desktop:invisible",
									)}
								>
									{aisle}
								</span>
							</span>
							<span
								aria-hidden="true"
								className="hidden size-(--touch-target) shrink-0 place-items-center text-label-secondary desktop:-ml-row-gap desktop:grid"
							>
								<Icon name="more" size="sm" className="row-more" />
							</span>
						</button>
					}
				/>
			</ChangeHighlight>
		</SwipeRow>
	)
}

/** The Pantry's groups, or what stands there when it has none. */
export function PantryList({ items, empty }: { items: PantryEntry[]; empty?: ReactNode }) {
	const verbsOf = usePantryVerbs()
	const groups = pantryGroups(items)
	const order = groups.flatMap((group, index) => [
		...(index > 0 ? [`#over ${group.id}`] : []),
		`#${group.id}`,
		...group.items.map((item) => item.id),
	])
	return (
		<ListMotion order={groups.length ? order : ["#empty"]} className="flex flex-col pb-xl">
			{groups.length ? null : <div {...listItem("#empty")}>{empty}</div>}
			<PointerMenu
				sectionsFor={(id) => {
					const item = items.find((each) => each.id === id)
					return item ? [{ rows: verbsOf(item).rows }] : []
				}}
			>
				{groups.map((group, index) => (
					<section key={group.id} aria-labelledby={`pantry-${group.id}`}>
						{index > 0 ? (
							<div
								aria-hidden="true"
								className="mt-lg h-px bg-divider desktop:hidden"
								{...listItem(`#over ${group.id}`)}
							/>
						) : null}
						<div {...listItem(`#${group.id}`)} className={BAND}>
							<div
								className={cn(
									"flex items-baseline gap-sm px-xl pb-sm",
									index === 0 ? "pt-sm" : "pt-md",
									IN_BAND,
								)}
							>
								<h2 id={`pantry-${group.id}`} className="text-subtitle-strong text-label-primary">
									{group.title}
								</h2>
								{/* Beside the title on the phone (native); over the aisle column on the desktop (the lane
							    spacer takes back the band's gap, as the ⋯ lane does in a row). */}
								<span className="text-caption text-label-secondary tabular desktop:ml-auto desktop:pr-xs desktop:text-subtitle">
									<RollingCount value={group.items.length} />
								</span>
								<span
									aria-hidden="true"
									className="hidden w-(--touch-target) shrink-0 desktop:-ml-sm desktop:block"
								/>
							</div>
						</div>
						<ul>
							{group.items.map((item) => (
								<li key={item.id} {...listItem(item.id)}>
									<PantryRow
										item={item}
										verbs={verbsOf(item)}
										sameAisle={group.items.every((other) => other.aisle === item.aisle)}
									/>
								</li>
							))}
						</ul>
					</section>
				))}
			</PointerMenu>
		</ListMotion>
	)
}
