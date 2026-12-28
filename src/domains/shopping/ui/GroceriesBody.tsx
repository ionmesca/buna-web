// The Groceries tab's body: the list in its state (skeleton after the grace, failure with Retry,
// the taught empty, or the sections), then "Already in your pantry". The bag with what is ticked stands
// beside it on the desktop, where a thing opens in its place, and over it on a phone. An empty list has its
// one picture and no bag.
// On a phone the list ends with Clear N checked, where the thumb is when the shopping is done.
// A receipt just opened from Chat leads the list as a strip with Undo (Chat's useReceiptStrip).
import { type ReactNode, useId, useRef, useState } from "react"
import type { Loadable } from "@/backend"
import { cn } from "@/design-system/cn"
import { ListMotion, listItem } from "@/design-system/components/ListMotion"
import { ReceiptStrip } from "@/design-system/components/ReceiptStrip"
import { READING } from "@/design-system/layout"
import { Button } from "@/design-system/primitives/button"
import { useClosedWhenHidden } from "@/design-system/when-hidden"
import { useReceiptStrip } from "@/domains/chat"
import type { UnitsLens } from "@/domains/measure"
import { useFocusBack } from "@/lib/focus-kept"
import { type GroceryList as List, usePantryExclusions } from "../data"
import { type Grocery, type Grouping, type Section, sectionsFor } from "../rules"
import { useBag } from "./Bag"
import { BagBeside, BagHeader, type Beside } from "./BagCard"
import { GroceryList, groceryOrder } from "./GroceryList"
import { OpenItem } from "./ItemView"
import { PantryPanel, usePantryNotice } from "./PantryPanel"
import { GroceriesEmpty, ListLoading, LoadFailure } from "./states"

export type PantryNotice = ReturnType<typeof usePantryNoticeState>

/** The staples left off and whether their notice shows. */
export function usePantryNoticeState() {
	const exclusions = usePantryExclusions()
	return { exclusions, notice: usePantryNotice(exclusions) }
}

interface GroceriesProps {
	grouping: Grouping
	lens: UnitsLens
	desktop: boolean
	pantry: PantryNotice
	/** The phone's Clear at the end of the list; the desktop has it in the header. */
	clear?: Clear
	/** The card beside the list; without one (a phone, a narrow window) the bag stands over the list and a
	 *  thing opens as a sheet. */
	Beside?: Beside
	/** Shares the list in words, by the bag, while it is a household's first. */
	share: ReactNode
	/** Closes the recipe that covers that card. */
	onReadClose?(): void
	onOpenSection(section: Section): void
}

export function GroceriesBody({ list, ...props }: GroceriesProps & { list: Loadable<List> }) {
	const { Beside, share } = props
	const [dish, setDish] = useState<string | null>(null)
	useClosedWhenHidden(setDish, null)
	const bag = useBag(list.status === "ready" ? list.data.lines : NONE)
	/** A dish whose things have all left the list is no longer looked for. */
	const chosen = bag.dishes.some(({ id }) => id === dish) ? dish : null
	const beside = Beside ? (
		<BagBeside {...{ bag, Beside, share }} dish={chosen} onDish={setDish} />
	) : bag.total ? (
		<BagHeader {...{ bag, share }} />
	) : null
	if (list.status === "loading")
		return (
			<>
				<ListLoading label="Loading your list…" />
				{beside}
			</>
		)
	if (list.status === "error")
		return (
			<LoadFailure
				title="Couldn't load your list"
				message={list.error.message}
				onRetry={list.retry}
			/>
		)
	return <Groceries {...props} list={list.data} dish={chosen} bag={bag.total ? beside : null} />
}

const NONE: Grocery[] = []

function useOpenLine(lines: Grocery[]) {
	const [open, setOpen] = useState<string | null>(null)
	useClosedWhenHidden(setOpen, null)
	return { line: lines.find(({ id }) => id === open), setOpen }
}

function Groceries({
	list: { listId, lines },
	grouping,
	lens,
	desktop,
	pantry: { exclusions, notice },
	clear,
	Beside,
	onReadClose,
	dish,
	bag,
	onOpenSection,
}: Omit<GroceriesProps, "share"> & {
	list: List
	/** The one dish whose things are looked for. */
	dish: string | null
	/** Beside the list, or over it. */
	bag: ReactNode
}) {
	const strip = useReceiptStrip("shopping")
	const id = useId()
	const page = useRef<HTMLDivElement>(null)
	const { line, setOpen } = useOpenLine(lines)
	const open = line?.id ?? null
	useFocusBack(page, open)
	const sections = sectionsFor(lines, grouping)
	const order = [
		...(strip ? ["#receipt"] : []),
		...(bag && !Beside ? ["#bag"] : []),
		...(sections.length ? groceryOrder(sections) : ["#empty"]),
		...(clear ? ["#clear"] : []),
		...(notice.visible ? ["#left-off"] : []),
	]
	return (
		<div ref={page} className="grow">
			<ListMotion order={order} className="min-w-0 pb-xl">
				{strip ? (
					<div
						className={cn("px-xl pb-sm desktop:px-lg desktop:pt-sm", READING)}
						{...listItem("#receipt")}
					>
						<ReceiptStrip key={strip.id} {...strip} />
					</div>
				) : null}
				{bag && !Beside ? <div {...listItem("#bag")}>{bag}</div> : null}
				{sections.length ? (
					<GroceryList
						{...{ listId, sections, grouping, lens, desktop, open, dish, onOpenSection }}
						onOpen={(next) => {
							setOpen(next === open && !onReadClose ? null : next)
							onReadClose?.()
						}}
					/>
				) : (
					<div {...listItem("#empty")}>
						<GroceriesEmpty />
					</div>
				)}
				{clear ? <ClearRow {...clear} /> : null}
				{notice.visible ? (
					<div className={cn("px-xl pt-xl desktop:px-lg", READING)} {...listItem("#left-off")}>
						<PantryPanel
							items={exclusions}
							onDismiss={notice.dismiss}
							headingId={`${id}-left-off`}
							picture={sections.length > 0}
						/>
					</div>
				) : null}
			</ListMotion>
			{Beside && !line ? bag : null}
			<OpenItem
				// A window made narrow with a recipe open: the thing's sheet waits until the recipe is closed.
				line={!Beside && onReadClose ? undefined : line}
				{...{ lens, Beside }}
				onClose={() => setOpen(null)}
			/>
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
