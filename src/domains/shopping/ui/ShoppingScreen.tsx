// Shopping: Groceries and the Pantry (native ShoppingView.swift; web layout shopGroceries /
// shopPantry / pantryPanel). The route hands in the URL state and the shell's frame; everything the
// screen does goes through the action layer. What rests beside it on the desktop (the bag, the shelf) goes
// in the card the route hands in.
import {
	type ComponentType,
	type ReactNode,
	useEffectEvent,
	useLayoutEffect,
	useState,
} from "react"
import { useRunAction } from "@/actions"
import type { Loadable } from "@/backend"
import { useScreenContext } from "@/context"
import type { MenuSection } from "@/design-system/components/AdaptiveMenu"
import { PinnedRow } from "@/design-system/components/PinnedRow"
import { useClosedWhenHidden } from "@/design-system/when-hidden"
import { useUnits } from "@/domains/measure"
import { type GroceryList as List, useGroceries, usePantry, useShareLink } from "../data"
import { useFirstList } from "../first-list"
import { checkedCount, type Grouping, staleLine } from "../rules"
import type { ShoppingSearch, ShoppingTab } from "../search"
import { AddDrawer } from "./AddDrawer"
import type { Beside } from "./BagCard"
import {
	clearFrom,
	clearLabel,
	type Frame,
	HeaderControls,
	RoomTabs,
	StaleHint,
	TabRow,
} from "./Controls"
import { GroceriesBody, usePantryNoticeState } from "./GroceriesBody"
import { PantryList } from "./PantryTab"
import { SectionMenu, type SectionRef } from "./SectionMenu"
import { ShareTheList } from "./Share"
import { shoppingOptions } from "./shopping-options"
import { ListLoading, LoadFailure, PantryEmpty } from "./states"

export interface ShoppingScreenProps {
	search: ShoppingSearch
	/** Merges into the URL's search (the route's navigate). */
	onSearch(patch: Partial<ShoppingSearch>): void
	frame: Frame
	/** The shell's screen chrome: title, tabs, header controls, then the body. */
	Frame: ComponentType<{
		title: string
		tabs?: ReactNode
		actions?: ReactNode
		/** What the room can do, behind its name on a phone. */
		options?: readonly MenuSection[]
		children: ReactNode
	}>
	/** The shell's card beside the page; none on a phone and in a window without room for it. */
	Beside?: Beside
	/** While a recipe reads over that card: a thing pressed in the list takes its place. */
	onReadClose?(): void
	/** For the staleness line's "2 hours ago"; the real clock by default. */
	now?: () => number
}

function PantryBody({ pantry, Beside }: { pantry: ReturnType<typeof usePantry>; Beside?: Beside }) {
	// Asked for with the list: a failure from before the tab was opened is not what it opens on.
	const open = useEffectEvent(() => {
		if (pantry.status === "error") pantry.retry()
	})
	useLayoutEffect(() => open(), [])
	if (pantry.status === "loading") return <ListLoading label="Loading your pantry…" />
	if (pantry.status === "error")
		return (
			<LoadFailure
				title="Couldn't load your pantry"
				message={pantry.error.message}
				onRetry={pantry.retry}
			/>
		)
	return <PantryList items={pantry.data} Beside={Beside} empty={<PantryEmpty />} />
}

function useListFacts(list: Loadable<List>, search: ShoppingSearch) {
	const ready = list.status === "ready" ? list.data : null
	const tab = search.tab ?? "groceries"
	const grouping: Grouping = search.group ?? ready?.grouping ?? "aisle"
	const checked = ready ? checkedCount(ready.lines) : 0
	/** There is something to group and to measure. */
	const filled = Boolean(ready?.lines.length)
	useScreenContext("shopping", "shop", {
		tab,
		grouping,
		listId: ready?.listId ?? null,
		lines: ready?.lines.length ?? null,
		checked: ready ? checked : null,
	})
	return { ready, tab, grouping, checked, filled }
}

function useListVerbs(onSearch: ShoppingScreenProps["onSearch"]) {
	const setGrouping = useRunAction("set_shopping_grouping")
	const clear = useRunAction("clear_checked_shopping_items")
	return {
		onTab: (next: ShoppingTab) => onSearch({ tab: next === "groceries" ? undefined : next }),
		onGrouping: (next: Grouping) => {
			onSearch({ group: next })
			void setGrouping.run({ grouping: next })
		},
		onClear: () => void clear.run({}),
	}
}

/** The section whose menu is open, kept while it closes. */
function useSectionMenu() {
	const [open, setOpen] = useState(false)
	useClosedWhenHidden(setOpen)
	const [target, setTarget] = useState<SectionRef | null>(null)
	return {
		open,
		target,
		show(section: SectionRef) {
			setTarget(section)
			setOpen(true)
		},
		close: () => setOpen(false),
	}
}

export function ShoppingScreen(props: ShoppingScreenProps) {
	const { search, onSearch, frame, Frame, Beside, onReadClose, now = Date.now } = props
	const list = useGroceries()
	const { ready, tab, grouping, checked, filled } = useListFacts(list, search)
	const link = useShareLink(window.location.origin)
	// A remembered list is drawn before its link is known: Share keeps its place meanwhile.
	const shareUrl = link === undefined && !ready?.listId ? null : link
	const first = useFirstList(checked > 0) && (!ready || (filled && !checked))
	const [lens, setLens] = useUnits()
	const { onTab, onGrouping, onClear } = useListVerbs(onSearch)
	const section = useSectionMenu()
	// Asked for with the list, so its tab opens on it.
	const pantry = usePantry()
	const notice = usePantryNoticeState()
	const stale =
		tab === "groceries" && ready && ready.staleSince !== undefined ? (
			<StaleHint message={staleLine(ready.staleSince, now())} />
		) : null
	const desktop = frame === "desktop"
	return (
		<Frame
			title="Shopping"
			tabs={
				desktop ? (
					<TabRow
						{...{ tab, onTab, onGrouping, checked, onClear }}
						grouping={filled ? grouping : undefined}
					/>
				) : undefined
			}
			options={
				filled && tab === "groceries"
					? shoppingOptions({ grouping, onGrouping, lens, onLens: setLens, checked, onClear })
					: undefined
			}
			actions={
				<HeaderControls
					{...{ frame, tab, filled, lens }}
					shareUrl={first ? null : shareUrl}
					onLens={setLens}
				/>
			}
		>
			{desktop ? (
				stale
			) : (
				<PinnedRow>
					<RoomTabs {...{ tab, onTab }} />
					{stale}
				</PinnedRow>
			)}
			{tab === "pantry" ? (
				<PantryBody {...{ pantry, Beside }} />
			) : (
				<GroceriesBody
					list={list}
					{...{ grouping, lens, desktop, Beside, onReadClose }}
					pantry={notice}
					share={ready && first && shareUrl !== null ? <ShareTheList url={shareUrl} /> : null}
					clear={
						!desktop && checked > 0
							? { label: clearLabel(checked), run: () => clearFrom(onClear) }
							: undefined
					}
					onOpenSection={({ id, title }) => section.show({ grouping, id, title })}
				/>
			)}
			<SectionMenu
				open={section.open}
				target={section.target}
				lines={ready?.lines ?? []}
				grouping={grouping}
				onClose={section.close}
			/>
			<AddDrawer sheet={search.sheet ?? null} onClose={() => onSearch({ sheet: undefined })} />
		</Frame>
	)
}
