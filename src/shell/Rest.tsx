// What stands beside a room's list while nothing is open there (the evening beside the Plan): a card in
// the place and at the width a recipe opens in, so opening one moves nothing in the list. The recipe
// slides over it, and it waits underneath (shell.css). The desktop's alone, and only where the table has
// room for two cards (`useRest`); a room kept hidden takes its card with it.
import { type ReactNode, useEffect, useLayoutEffect, useSyncExternalStore } from "react"
import { createPortal } from "react-dom"
import { lastEscape } from "@/actions"
import { IconButton } from "@/design-system/components/IconButton"
import { ScrollBar } from "@/design-system/components/ScrollBar"
import { askOpenIn } from "./ask-state"
import { useTable } from "./cards"
import { useFrame } from "./frame"
import { shellPreferences } from "./preferences"
import { currentHref } from "./router-port"

/** Where a table holds two cards, in rem: shell.css says the same (`@container table`). */
const TWO_CARDS = 56

function roomForTwo() {
	const style = getComputedStyle(document.documentElement)
	const px = (token: string) => Number.parseFloat(style.getPropertyValue(token)) || 0
	const { folded } = shellPreferences.get()
	const sidebar = px(folded ? "--sidebar-width-folded" : "--sidebar-width")
	const table = window.innerWidth - sidebar - px("--spacing-sm")
	return table >= TWO_CARDS * Number.parseFloat(style.fontSize)
}

function onRoom(changed: () => void) {
	window.addEventListener("resize", changed)
	const stop = shellPreferences.subscribe(changed)
	return () => {
		window.removeEventListener("resize", changed)
		stop()
	}
}

/** The card, or nothing in a window too narrow for two: there a room keeps over its list what would rest
 *  beside it, as it does on a phone. */
export function useRest() {
	return useSyncExternalStore(onRoom, roomForTwo, () => true) ? Rest : undefined
}

export interface RestProps {
	/** What the card is about: the line at its top, and its name. */
	title: string
	/** For one thing out of many (a day of the calendar, a thing on the list): the way back to what rests
	 *  here. Escape goes it too. */
	onClose?(): void
	/** For a step into what the card is about: back to its first page. */
	onBack?(): void
	children: ReactNode
}

export function Rest({ title, onClose, onBack, children }: RestProps) {
	const { beside } = useTable()
	const desktop = useFrame() === "desktop"
	const place = desktop ? beside : null
	useLayoutEffect(() => {
		if (!place) return
		place.dataset.rest = ""
		return () => void delete place.dataset.rest
	}, [place])
	useEffect(() => {
		if (!place || !onClose) return
		// What covers it closes first: the recipe over it, or Ask.
		return lastEscape(() => {
			const covered = "open" in place.dataset || askOpenIn(new URL(currentHref()).search)
			if (!covered) onClose()
		})
	}, [place, onClose])
	if (!place) return null
	return createPortal(
		<aside aria-label={title} className="table-card rest-card">
			<div className="flex min-w-0 flex-1 flex-col overflow-y-auto rounded-[inherit]">
				<header className="card-bar sticky top-0 z-10 flex h-(--header-height) shrink-0 items-center bg-background px-lg">
					{onBack ? (
						<IconButton
							icon="chevronLeft"
							size="desktop"
							aria-label="Back"
							className="-ml-sm mr-xs"
							onClick={onBack}
						/>
					) : null}
					<h2 className="min-w-0 flex-1 truncate text-subtitle-strong text-label-primary">
						{title}
					</h2>
					{onClose ? (
						<IconButton icon="close" size="desktop" aria-label="Close" onClick={onClose} />
					) : null}
				</header>
				{children}
			</div>
			<ScrollBar className="top-(--header-height)" />
		</aside>,
		place,
	)
}
