// The desktop's table and its cards (docs/decisions/2026-12-26-page-card-and-panel.md): the page is a
// card that scrolls by itself, a recipe or Ask Buna is a second card at its right, and a strip of the
// table under them holds the way into Ask. On a phone none of this is drawn: the same elements stand in
// the tree with no box, so a window that crosses 700 px keeps the page as it is.
import { createContext, type ReactNode, useContext, useMemo, useState } from "react"
import { useRunAction } from "@/actions"
import { useAssistant } from "@/backend"
import { Icon } from "@/design-system/icons/Icon"
import { useAskOpen } from "./ask-state"
import { placeOf } from "./rooms"

interface Table {
	/** The page's card. */
	page: HTMLElement | null
	/** Where the card beside it is drawn. */
	beside: HTMLElement | null
	/** Where the pill of a cook that was put down is drawn (CookPill.tsx). */
	pill: HTMLElement | null
	/** Where a page's own menu is drawn in the sidebar, in the rooms' place (InSidebar.tsx). */
	menu: HTMLElement | null
}

const TableContext = createContext<Table>({ page: null, beside: null, pill: null, menu: null })
const PlacesContext = createContext<{
	page(node: HTMLElement | null): void
	beside(node: HTMLElement | null): void
	pill(node: HTMLElement | null): void
	menu(node: HTMLElement | null): void
} | null>(null)

/** Above the frame and the kept screens: the frame lays the table, and a screen finds its place there. */
export function TableHome({ children }: { children: ReactNode }) {
	const [page, setPage] = useState<HTMLElement | null>(null)
	const [beside, setBeside] = useState<HTMLElement | null>(null)
	const [pill, setPill] = useState<HTMLElement | null>(null)
	const [menu, setMenu] = useState<HTMLElement | null>(null)
	const table = useMemo(() => ({ page, beside, pill, menu }), [page, beside, pill, menu])
	const [places] = useState({ page: setPage, beside: setBeside, pill: setPill, menu: setMenu })
	return (
		<PlacesContext.Provider value={places}>
			<TableContext.Provider value={table}>{children}</TableContext.Provider>
		</PlacesContext.Provider>
	)
}

export const useTable = () => useContext(TableContext)

/** On the desktop in the strip under the cards, on a phone over the bar. */
export const PillPlace = () => <div ref={useContext(PlacesContext)?.pill} className="contents" />

/** In the sidebar, where the rooms stand otherwise. */
export const MenuPlace = () => <div ref={useContext(PlacesContext)?.menu} className="contents" />

/** The page's card with the place beside it. */
export function Cards({
	desktop,
	children,
	ask,
}: {
	desktop: boolean
	children: ReactNode
	/** The Ask panel, which stands at the right too, over a recipe if there is one. */
	ask: ReactNode
}) {
	const places = useContext(PlacesContext)
	return (
		<div className={desktop ? "table-cards" : "contents"}>
			<div ref={places?.page} className={desktop ? "table-card page-card" : "contents"}>
				{children}
			</div>
			<div ref={places?.beside} data-slot="beside" className="contents" />
			{ask}
		</div>
	)
}

/** The strip of table under the cards: a cook that was put down, and Ask Buna, right under where it opens. */
export function UnderTheCards({ pathname }: { pathname: string }) {
	const open = useAskOpen()
	const { run } = useRunAction("open_ask")
	const chat = placeOf(pathname).room === "chat"
	return (
		<footer className="flex h-(--content-bottom) shrink-0 items-center justify-end gap-xs pb-[env(safe-area-inset-bottom)]">
			<PillPlace />
			{useAssistant() ? (
				<button
					type="button"
					// Current on the Chat page; pressed while Ask is open over another page (F36).
					aria-current={chat ? "page" : undefined}
					aria-pressed={chat ? undefined : open}
					onClick={() => void run({})}
					className="press-scale hover-wash relative flex h-7 cursor-pointer items-center gap-xs rounded-chip px-sm text-footnote text-label-secondary pointer-coarse:after:absolute pointer-coarse:after:inset-x-0 pointer-coarse:after:top-1/2 pointer-coarse:after:h-(--touch-target) pointer-coarse:after:-translate-y-1/2 aria-pressed:text-label-primary aria-[current]:text-label-primary"
				>
					<Icon name="chat" active={open || chat} size="sm" />
					Ask Buna
				</button>
			) : null}
		</footer>
	)
}
