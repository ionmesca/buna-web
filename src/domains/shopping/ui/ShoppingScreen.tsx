// Shopping: Groceries and the Pantry (native ShoppingView.swift; web layout shopGroceries /
// shopPantry / pantryPanel). The route hands in the URL state and the shell's frame; everything the
// screen does goes through the action layer. "Already in your pantry" closes the list, and moves to
// a right rail once the main column is 780 px wide.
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
import { PinnedRow } from "@/design-system/components/PinnedRow"
import { useClosedWhenHidden } from "@/design-system/when-hidden"
import { useUnits } from "@/domains/measure"
import { type GroceryList as List, useGroceries, usePantry, useShareLink } from "../data"
import { checkedCount, type Grouping, staleLine } from "../rules"
import type { ShoppingSearch } from "../search"
import { AddDrawer } from "./AddDrawer"
import { type Frame, HeaderControls, StaleHint, TabRow } from "./Controls"
import { GroceriesBody, usePantryNoticeState } from "./GroceriesBody"
import { PantryList } from "./PantryTab"
import { SectionMenu, type SectionRef } from "./SectionMenu"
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
		children: ReactNode
	}>
	/** For the staleness line's "2 hours ago"; the real clock by default. */
	now?: () => number
}

function PantryBody({ pantry }: { pantry: ReturnType<typeof usePantry> }) {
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
	return <PantryList items={pantry.data} empty={<PantryEmpty />} />
}

function useListFacts(list: Loadable<List>, search: ShoppingSearch) {
	const ready = list.status === "ready" ? list.data : null
	const tab = search.tab ?? "groceries"
	const grouping: Grouping = search.group ?? ready?.grouping ?? "aisle"
	const checked = ready ? checkedCount(ready.lines) : 0
	useScreenContext("shopping", "shop", {
		tab,
		grouping,
		listId: ready?.listId ?? null,
		lines: ready?.lines.length ?? null,
		checked: ready ? checked : null,
	})
	return { ready, tab, grouping, checked }
}

export function ShoppingScreen({
	search,
	onSearch,
	frame,
	Frame,
	now = Date.now,
}: ShoppingScreenProps) {
	const list = useGroceries()
	const { ready, tab, grouping, checked } = useListFacts(list, search)
	const link = useShareLink(window.location.origin)
	// A remembered list is drawn before its link is known: Share keeps its place meanwhile.
	const shareUrl = link === undefined && !ready?.listId ? null : link
	const [lens, setLens] = useUnits()
	const setGrouping = useRunAction("set_shopping_grouping")
	const clear = useRunAction("clear_checked_shopping_items")
	const [sectionOpen, setSectionOpen] = useState(false)
	useClosedWhenHidden(setSectionOpen)
	const [section, setSection] = useState<SectionRef | null>(null)
	// Asked for with the list, so its tab opens on it.
	const pantry = usePantry()
	const notice = usePantryNoticeState()
	const header = (
		<HeaderControls frame={frame} tab={tab} shareUrl={shareUrl} lens={lens} onLens={setLens} />
	)
	const row = (
		<TabRow
			tab={tab}
			onTab={(next) => onSearch({ tab: next === "groceries" ? undefined : next })}
			grouping={ready ? grouping : undefined}
			onGrouping={(next) => {
				onSearch({ group: next })
				void setGrouping.run({ grouping: next })
			}}
			checked={tab === "groceries" ? checked : 0}
			onClear={() => void clear.run({})}
		/>
	)
	const stale =
		tab === "groceries" && ready && ready.staleSince !== undefined ? (
			<StaleHint message={staleLine(ready.staleSince, now())} />
		) : null
	const desktop = frame === "desktop"
	return (
		<Frame title="Shopping" tabs={desktop ? row : undefined} actions={header}>
			{desktop ? (
				stale
			) : (
				<PinnedRow>
					{row}
					{stale}
				</PinnedRow>
			)}
			{tab === "pantry" ? (
				<PantryBody pantry={pantry} />
			) : (
				<GroceriesBody
					list={list}
					grouping={grouping}
					lens={lens}
					pantry={notice}
					onOpenSection={(open) => {
						setSection({ grouping, id: open.id, title: open.title })
						setSectionOpen(true)
					}}
				/>
			)}
			<SectionMenu
				open={sectionOpen}
				target={section}
				lines={ready?.lines ?? []}
				grouping={grouping}
				onClose={() => setSectionOpen(false)}
			/>
			<AddDrawer sheet={search.sheet ?? null} onClose={() => onSearch({ sheet: undefined })} />
		</Frame>
	)
}
