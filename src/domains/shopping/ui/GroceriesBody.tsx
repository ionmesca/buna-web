// The Groceries tab's body: the list in its state (skeleton after the grace, failure with Retry,
// the taught empty, or the sections), then "Already in your pantry". Below a 780 px main column the
// panel closes the list; at 780 and wider it rides a sticky right rail (the prototype's shop-rail),
// and the body fills the column, so the panel stays in view however short the list. The rail's card
// is never taller than the window (a long run of staples scrolls inside it, so its top and ✕ stay
// in reach), and under "Nothing to buy", where the bag stands, it shows no picture.
// On a phone the list ends with Clear N checked, where the thumb is when the shopping is done.
// A receipt just opened from Chat leads the list as a strip with Undo (Chat's useReceiptStrip).
import { type ReactNode, useId } from "react"
import type { Loadable } from "@/backend"
import { cn } from "@/design-system/cn"
import { ListMotion, listItem } from "@/design-system/components/ListMotion"
import { ReceiptStrip } from "@/design-system/components/ReceiptStrip"
import { READING } from "@/design-system/layout"
import { Button } from "@/design-system/primitives/button"
import { useReceiptStrip } from "@/domains/chat"
import type { UnitsLens } from "@/domains/measure"
import { type GroceryList as List, usePantryExclusions } from "../data"
import { type Grouping, type Section, sectionsFor } from "../rules"
import { GroceryList, groceryOrder } from "./GroceryList"
import { PantryPanel, usePantryNotice } from "./PantryPanel"
import { GroceriesEmpty, ListLoading, LoadFailure } from "./states"

// The list keeps its reading column and the rail stands beside it, however wide the window: what is
// left over goes past the panel, never between the two. It keeps the rail's column with nothing in it
// too, so the list is as wide with the panel as without.
const RAIL =
	"@min-[780px]/main:grid @min-[780px]/main:grid-cols-[minmax(0,45rem)_minmax(clamp(272px,32%,320px),1fr)]"

export type PantryNotice = ReturnType<typeof usePantryNoticeState>

/** The staples left off and whether their notice shows. */
export function usePantryNoticeState() {
	const exclusions = usePantryExclusions()
	return { exclusions, notice: usePantryNotice(exclusions) }
}

export function GroceriesBody({
	list,
	grouping,
	lens,
	pantry: { exclusions, notice },
	clear,
	onOpenSection,
}: {
	list: Loadable<List>
	grouping: Grouping
	lens: UnitsLens
	pantry: PantryNotice
	/** The phone's Clear at the end of the list; the desktop has it in the header. */
	clear?: Clear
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
		...(clear ? ["#clear"] : []),
		...(notice.visible ? ["#left-off"] : []),
	]
	const panel = (where: "rail" | "inline") => (
		<PantryPanel
			items={exclusions}
			onDismiss={notice.dismiss}
			headingId={`${id}-${where}`}
			layout={where}
			picture={sections.length > 0}
		/>
	)
	return (
		<div className={cn("grow", RAIL)}>
			<ListMotion order={order} className="min-w-0 pb-xl">
				{strip ? (
					<div
						className={cn("px-xl pb-sm desktop:px-lg desktop:pt-sm", READING)}
						{...listItem("#receipt")}
					>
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
				{clear ? <ClearRow {...clear} /> : null}
				{notice.visible ? (
					<div className="px-xl pt-xl @min-[780px]/main:hidden" {...listItem("#left-off")}>
						{panel("inline")}
					</div>
				) : null}
			</ListMotion>
			<Rail>{notice.visible ? panel("rail") : null}</Rail>
		</div>
	)
}

interface Clear {
	label: string
	run(): void
}

function ClearRow({ label, run }: Clear) {
	return (
		<div className="px-xl pt-lg" {...listItem("#clear")}>
			<Button variant="quiet" className="min-h-13 w-full text-body" onClick={run}>
				{label}
			</Button>
		</div>
	)
}

/** The desktop's side column: the panel stays in view beside the list, and fades when it goes. */
function Rail({ children }: { children: ReactNode }) {
	return (
		<div className="hidden p-lg @min-[780px]/main:block">
			<ListMotion
				order={children ? ["#left-off"] : []}
				layout="grid"
				className="h-full max-w-[calc(320px-2*var(--spacing-lg))]"
			>
				{children ? (
					<div
						className="sticky top-[calc(var(--header-height)+var(--spacing-lg))] flex max-h-[calc(var(--page-height,100dvh)-var(--header-height)-2*var(--spacing-lg))] flex-col"
						{...listItem("#left-off")}
					>
						{children}
					</div>
				) : null}
			</ListMotion>
		</div>
	)
}
