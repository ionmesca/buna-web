// The Pantry tab: the shelf (Shelf.tsx), then Staples and Usually have, each with its total and no ring (an
// inventory, not a task list). At the end of every row a cart says it is used up and puts it on the list.
// The other verbs (re-grade, Remove) live behind the row, opened by a click, Enter or a right-click. Writes
// are optimistic and acknowledged; using up and Remove offer Undo. On the phone a row is native's two lines
// (name over aisle). On the desktop it is one line, like Groceries beside it: the aisle in a trailing
// column, a ⋯ that shows while the row is pointed at, and the cart where the check stands there.
import type { MouseEvent, ReactNode } from "react"
import { useRunAction } from "@/actions"
import { cn } from "@/design-system/cn"
import { AdaptiveMenu, type MenuRow } from "@/design-system/components/AdaptiveMenu"
import { ChangeHighlight } from "@/design-system/components/ChangeHighlight"
import { IconButton } from "@/design-system/components/IconButton"
import { IngredientThumb } from "@/design-system/components/IngredientThumb"
import { ListMotion, listItem } from "@/design-system/components/ListMotion"
import { PointerMenu } from "@/design-system/components/PointerMenu"
import { RollingCount } from "@/design-system/components/RollingCount"
import { SwipeRow } from "@/design-system/components/SwipeRow"
import { Icon } from "@/design-system/icons/Icon"
import { BAND, READING } from "@/design-system/layout"
import { useFirstPress } from "@/lib/first-press"
import { useJustChanged } from "@/lib/just-changed"
import type { PantryEntry } from "../data"
import { pantryGroups } from "../pantry/rules"
import { AISLES } from "../rules"
import type { Beside } from "./BagCard"
import { FACE, IN_BAND, MENU_LANE, PART, ROW_END, ROW_WASH } from "./GroceryRow"
import { PantryShelf } from "./Shelf"

const AISLE_LABEL = new Map(AISLES.map((aisle) => [aisle.id, aisle.label]))

type Verbs = { rows: MenuRow[]; onRemove(): unknown; onUsed(press: MouseEvent): void }

/** What can be done with a line: its menu's rows, Remove for the swipe, and the cart. */
function usePantryVerbs(): (item: PantryEntry) => Verbs {
	const update = useRunAction("update_pantry_item")
	const remove = useRunAction("remove_pantry_item")
	const out = useRunAction("pantry_out")
	const isFirst = useFirstPress()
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
		// The next one moves into its place, on the shelf and in the list.
		const onUsed = (press: MouseEvent) =>
			void (isFirst(press) && out.run({ pantryItemId: item.id, name: item.name }))
		return { rows, onRemove, onUsed }
	}
}

function PantryRow({
	item,
	verbs: { rows, onRemove, onUsed },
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
				<div
					data-menu-for={item.id}
					className={cn(
						"press-row relative flex items-center has-data-open:bg-muted data-menu-open:bg-muted",
						ROW_WASH,
					)}
				>
					<AdaptiveMenu
						label={item.name}
						sections={[{ rows }]}
						// The menu's end stands under the ⋯.
						align="end"
						trigger={
							<button
								type="button"
								data-row-body=""
								aria-label={`${item.name}, ${aisle}`}
								className={cn(
									PART,
									"min-w-0 flex-1 gap-lg pl-xl outline-offset-[-2px] desktop:gap-row-gap desktop:pl-sm",
								)}
							>
								<IngredientThumb {...FACE} category={item.aisle} imageUrl={item.imageUrl} />
								<span className="flex min-w-0 flex-col desktop:contents">
									<span className="truncate text-row-title text-label-primary">{item.name}</span>
									<span
										className={cn(
											"truncate text-subtitle text-label-secondary desktop:ml-auto desktop:shrink-0 desktop:pl-md",
											sameAisle && "desktop:invisible",
										)}
									>
										{aisle}
									</span>
								</span>
								<span
									aria-hidden="true"
									className="hidden size-(--icon-button) shrink-0 place-items-center text-label-secondary desktop:-ml-xs desktop:grid"
								>
									<Icon name="more" size="sm" className="row-more" />
								</span>
							</button>
						}
					/>
					<span className={cn("shrink-0 desktop:pr-0", ROW_END)}>
						<IconButton
							icon="addToShopping"
							aria-label={`Used up: put on the list, ${item.name}`}
							onClick={onUsed}
							className="text-label-secondary"
						/>
					</span>
				</div>
			</ChangeHighlight>
		</SwipeRow>
	)
}

function GroupHeader({
	group,
	index,
}: {
	group: ReturnType<typeof pantryGroups<PantryEntry>>[number]
	index: number
}) {
	return (
		<div {...listItem(`#${group.id}`)} className={BAND}>
			<div
				className={cn(
					"flex items-baseline gap-sm px-xl pb-sm",
					index === 0 ? "pt-sm" : "pt-md",
					IN_BAND,
				)}
			>
				<h2 id={`pantry-${group.id}`} className="text-section text-label-primary">
					{group.title}
				</h2>
				{/* Beside the title on the phone (native); over the aisle column on the desktop (the lane
			    spacer takes back the band's gap, as the ⋯ lane does in a row). */}
				<span
					className={cn(
						"text-caption text-label-secondary tabular desktop:ml-auto desktop:text-subtitle",
						MENU_LANE,
					)}
				>
					<RollingCount value={group.items.length} />
				</span>
				<span
					aria-hidden="true"
					className="hidden w-(--touch-target) shrink-0 desktop:-ml-0.5 desktop:block"
				/>
			</div>
		</div>
	)
}

/** The shelf and the Pantry's groups, or what stands there when it has none. */
export function PantryList({
	items,
	empty,
	Beside,
}: {
	items: PantryEntry[]
	empty?: ReactNode
	/** The card beside the page, for the shelf; without one it hangs over the list. */
	Beside?: Beside
}) {
	const verbsOf = usePantryVerbs()
	const groups = pantryGroups(items)
	const shelf = (
		<PantryShelf
			items={groups.flatMap((group) => group.items)}
			Beside={Beside}
			onUsed={(item, press) => verbsOf(item).onUsed(press)}
		/>
	)
	const order = groups.flatMap((group, index) => [
		...(index > 0 ? [`#over ${group.id}`] : []),
		`#${group.id}`,
		...group.items.map((item) => item.id),
	])
	return (
		<ListMotion
			order={groups.length ? ["#shelf", ...order] : ["#empty"]}
			className="flex flex-col pb-xl"
		>
			{groups.length ? null : <div {...listItem("#empty")}>{empty}</div>}
			{groups.length && !Beside ? <div {...listItem("#shelf")}>{shelf}</div> : null}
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
						<GroupHeader {...{ group, index }} />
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
			{groups.length && Beside ? shelf : null}
		</ListMotion>
	)
}
