// The Groceries tab's body: the list in its state (skeleton after the grace, failure with Retry,
// the taught empty, or the sections), then "Already in your pantry". Below a 780 px main column the
// panel closes the list; at 780 and wider it rides a sticky right rail (the prototype's shop-rail),
// and the body fills the column, so the rail's hairline runs to the bottom however short the list.
// A receipt just opened from Chat leads the list as a strip with Undo (Chat's useReceiptStrip).
import { useId } from "react"
import type { Loadable } from "@/backend"
import { cn } from "@/design-system/cn"
import { ListMotion, listItem } from "@/design-system/components/ListMotion"
import { ReceiptStrip } from "@/design-system/components/ReceiptStrip"
import { READING } from "@/design-system/layout"
import { useReceiptStrip } from "@/domains/chat"
import type { UnitsLens } from "@/domains/measure"
import { type GroceryList as List, usePantryExclusions } from "../data"
import { type Grouping, type Section, sectionsFor } from "../rules"
import { GroceryList, groceryOrder } from "./GroceryList"
import { PantryPanel, usePantryNotice } from "./PantryPanel"
import { GroceriesEmpty, ListLoading, LoadFailure } from "./states"

// The list keeps its reading column and the rail stands beside it, however wide the window: what is
// left over goes past the panel, never between the two. TabRow (Controls) ends where the list does.
const RAIL =
	"@min-[780px]/main:grid @min-[780px]/main:grid-cols-[minmax(0,55rem)_minmax(clamp(272px,32%,320px),1fr)]"

export type PantryNotice = ReturnType<typeof usePantryNoticeState>

/** The staples left off and whether their notice shows; read by the screen, whose tab row lines
 *  up with the rail. */
export function usePantryNoticeState() {
	const exclusions = usePantryExclusions()
	return { exclusions, notice: usePantryNotice(exclusions) }
}

export function GroceriesBody({
	list,
	grouping,
	lens,
	pantry: { exclusions, notice },
	onOpenSection,
}: {
	list: Loadable<List>
	grouping: Grouping
	lens: UnitsLens
	pantry: PantryNotice
	onOpenSection(section: Section): void
}) {
	const strip = useReceiptStrip("shopping")
	const id = useId()
	if (list.status === "loading") return <ListLoading label="Loading your list…" />
	if (list.status === "error")
		return (
			<LoadFailure
				title="Couldn't load your list"
				message={list.error.message}
				onRetry={list.retry}
			/>
		)
	const sections = sectionsFor(list.data.lines, grouping)
	const order = [
		...(strip ? ["#receipt"] : []),
		...(sections.length ? groceryOrder(sections) : ["#empty"]),
		...(notice.visible ? ["#left-off"] : []),
	]
	const panel = (where: "rail" | "inline", className?: string) => (
		<PantryPanel
			items={exclusions}
			onDismiss={notice.dismiss}
			headingId={`${id}-${where}`}
			layout={where}
			// Under "Nothing to buy" the bag is already the screen's picture.
			picture={sections.length > 0}
			className={className}
		/>
	)
	return (
		<div className={cn("grow", notice.visible && RAIL)}>
			<ListMotion order={order} className="min-w-0 pb-xl">
				{strip ? (
					<div className={cn("px-xl pb-sm desktop:px-lg", READING)} {...listItem("#receipt")}>
						<ReceiptStrip key={strip.id} {...strip} />
					</div>
				) : null}
				{sections.length ? (
					<GroceryList
						listId={list.data.listId}
						sections={sections}
						grouping={grouping}
						lens={lens}
						onOpenSection={onOpenSection}
					/>
				) : (
					<div {...listItem("#empty")}>
						<GroceriesEmpty />
					</div>
				)}
				{notice.visible ? (
					<div className="px-xl pt-xl @min-[780px]/main:hidden" {...listItem("#left-off")}>
						{panel("inline")}
					</div>
				) : null}
			</ListMotion>
			{notice.visible ? (
				<aside className="hidden p-lg shadow-[inset_var(--hairline)_0_0_var(--color-separator)] @min-[780px]/main:block">
					{panel(
						"rail",
						// Never taller than the window: a long run of staples scrolls inside the card, so its top
						// and its ✕ stay in reach.
						"sticky top-[calc(var(--header-height)+var(--spacing-lg))] max-h-[calc(100dvh-var(--header-height)-2*var(--spacing-lg))] max-w-[calc(320px-2*var(--spacing-lg))]",
					)}
				</aside>
			) : null}
		</div>
	)
}
