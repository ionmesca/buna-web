// Shopping: Groceries and the Pantry (native ShoppingView.swift; web layout shopGroceries /
// shopPantry / pantryPanel). The route hands in the URL state and the shell's frame; everything the
// screen does goes through the action layer. "Already in your pantry" closes the list, and moves to
// a right rail once the main column is 780 px wide.
import { type ComponentType, type ReactNode, useState } from "react"
import { useRunAction } from "@/actions"
import type { Loadable } from "@/backend"
import { useScreenContext } from "@/context"
import { type UnitsLens, useUnits } from "@/domains/measure"
import { type GroceryList as List, useGroceries, usePantry, useShareLink } from "../data"
import { checkedCount, type Grouping, staleLine } from "../rules"
import type { ShoppingSearch } from "../search"
import { AddDrawer } from "./AddDrawer"
import { GroupingDrawer, UnitsDrawer } from "./ChoiceDrawers"
import { type Frame, HeaderControls, StaleHint, TabRow } from "./Controls"
import { GroceriesBody, usePantryNoticeState } from "./GroceriesBody"
import { PantryList } from "./PantryTab"
import { SectionDrawer, type SectionRef } from "./SectionDrawer"
import { ListLoading, LoadFailure, PantryEmpty } from "./states"

export interface ShoppingScreenProps {
	search: ShoppingSearch
	/** Merges into the URL's search (the route's navigate). */
	onSearch(patch: Partial<ShoppingSearch>): void
	frame: Frame
	/** The shell's screen chrome: title, header controls, then the body. */
	Frame: ComponentType<{ title: string; actions?: ReactNode; children: ReactNode }>
	/** For the staleness line's "2 hours ago"; the real clock by default. */
	now?: () => number
}

function PantryBody({ frame }: { frame: Frame }) {
	const pantry = usePantry()
	if (pantry.status === "loading") return <ListLoading label="Loading your pantry…" />
	if (pantry.status === "error")
		return (
			<LoadFailure
				title="Couldn't load your pantry"
				message={pantry.error.message}
				onRetry={pantry.retry}
			/>
		)
	return pantry.data.length ? <PantryList items={pantry.data} frame={frame} /> : <PantryEmpty />
}

type Drawer = "units" | "grouping" | "section" | null

function Drawers({
	drawer,
	close,
	section,
	lines,
	grouping,
	onGrouping,
	lens,
	onLens,
	search,
	onSearch,
}: {
	drawer: Drawer
	close(): void
	section: SectionRef | null
	lines: List["lines"]
	grouping: Grouping
	onGrouping(next: Grouping): void
	lens: UnitsLens
	onLens(next: UnitsLens): void
	search: ShoppingSearch
	onSearch(patch: Partial<ShoppingSearch>): void
}) {
	return (
		<>
			<SectionDrawer
				open={drawer === "section"}
				target={section}
				lines={lines}
				grouping={grouping}
				onClose={close}
			/>
			<GroupingDrawer
				open={drawer === "grouping"}
				value={grouping}
				onPick={onGrouping}
				onClose={close}
			/>
			<UnitsDrawer open={drawer === "units"} value={lens} onPick={onLens} onClose={close} />
			<AddDrawer sheet={search.sheet ?? null} onClose={() => onSearch({ sheet: undefined })} />
		</>
	)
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
	const shareUrl = useShareLink(window.location.origin)
	const [lens, setLens] = useUnits()
	const setGrouping = useRunAction("set_shopping_grouping")
	const clear = useRunAction("clear_checked_shopping_items")
	const [drawer, setDrawer] = useState<Drawer>(null)
	const [section, setSection] = useState<SectionRef | null>(null)
	const pantry = usePantryNoticeState()
	const header = (
		<HeaderControls
			frame={frame}
			tab={tab}
			shareUrl={shareUrl}
			lens={lens}
			onUnits={() => setDrawer("units")}
		/>
	)
	return (
		<Frame title="Shopping" actions={header}>
			<TabRow
				tab={tab}
				onTab={(next) => onSearch({ tab: next === "groceries" ? undefined : next })}
				grouping={ready ? grouping : undefined}
				onGrouping={() => setDrawer("grouping")}
				checked={tab === "groceries" ? checked : 0}
				onClear={() => void clear.run({})}
				rail={tab === "groceries" && ready !== null && pantry.notice.visible}
			/>
			{tab === "groceries" && ready && ready.staleSince !== undefined ? (
				<StaleHint message={staleLine(ready.staleSince, now())} />
			) : null}
			{tab === "pantry" ? (
				<PantryBody frame={frame} />
			) : (
				<GroceriesBody
					list={list}
					grouping={grouping}
					lens={lens}
					pantry={pantry}
					onOpenSection={(open) => {
						setSection({ grouping, id: open.id, title: open.title })
						setDrawer("section")
					}}
				/>
			)}
			<Drawers
				drawer={drawer}
				close={() => setDrawer(null)}
				section={section}
				lines={ready?.lines ?? []}
				grouping={grouping}
				onGrouping={(next) => {
					onSearch({ group: next })
					void setGrouping.run({ grouping: next })
				}}
				lens={lens}
				onLens={setLens}
				search={search}
				onSearch={onSearch}
			/>
		</Frame>
	)
}
