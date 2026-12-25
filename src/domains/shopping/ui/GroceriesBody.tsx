// The Groceries tab's body: the list in its state (skeleton after the grace, failure with Retry,
// the taught empty, or the sections), then "Already in your pantry". Below a 780 px main column the
// panel closes the list; at 780 and wider it rides a sticky right rail (the prototype's shop-rail),
// and the body fills the column, so the rail's hairline runs to the bottom however short the list.
// A receipt just opened from Chat leads the list as a strip with Undo (Chat's useReceiptStrip).
import { useId } from "react"
import type { Loadable } from "@/backend"
import { cn } from "@/design-system/cn"
import { ReceiptStrip } from "@/design-system/components/ReceiptStrip"
import { useReceiptStrip } from "@/domains/chat"
import type { UnitsLens } from "@/domains/measure"
import { type GroceryList as List, usePantryExclusions } from "../data"
import type { Grouping, Section } from "../rules"
import { GroceryList } from "./GroceryList"
import { PantryPanel, usePantryNotice } from "./PantryPanel"
import { GroceriesEmpty, ListLoading, LoadFailure } from "./states"

// The tab row's end (Controls TabRow) repeats the rail's width.
const RAIL =
	"@min-[780px]/main:grid @min-[780px]/main:grid-cols-[minmax(0,1fr)_clamp(272px,32%,320px)]"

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
	const panel = (where: "rail" | "inline", className: string) => (
		<PantryPanel
			items={exclusions}
			onDismiss={notice.dismiss}
			headingId={`${id}-${where}`}
			className={className}
		/>
	)
	return (
		<div className={cn("grow", notice.visible && RAIL)}>
			<div className="min-w-0 pb-xl">
				{strip ? (
					<div className="px-xl desktop:px-lg pt-xs pb-sm">
						<ReceiptStrip key={strip.id} {...strip} />
					</div>
				) : null}
				{list.data.lines.length ? (
					<GroceryList
						list={list.data}
						grouping={grouping}
						lens={lens}
						onOpenSection={onOpenSection}
					/>
				) : (
					<GroceriesEmpty />
				)}
				{notice.visible ? panel("inline", "mx-xl mt-xl @min-[780px]/main:hidden") : null}
			</div>
			{notice.visible ? (
				<aside className="hidden p-lg shadow-[inset_var(--hairline)_0_0_var(--color-separator)] @min-[780px]/main:block">
					{panel("rail", "sticky top-[calc(var(--header-height)+var(--spacing-lg))]")}
				</aside>
			) : null}
		</div>
	)
}
