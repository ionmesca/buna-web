// What stands beside a room's list while nothing is open there (the evening beside the Plan): a card in
// the place and at the width a recipe opens in, so opening one moves nothing in the list. The recipe
// slides over it, and it waits underneath (shell.css). The desktop's alone, and only where the table has
// room for two cards; a room kept hidden takes its card with it.
import { type ReactNode, useLayoutEffect } from "react"
import { createPortal } from "react-dom"
import { IconButton } from "@/design-system/components/IconButton"
import { ScrollBar } from "@/design-system/components/ScrollBar"
import { useTable } from "./cards"
import { useFrame } from "./frame"

export interface RestProps {
	/** What the card is about: the line at its top, and its name. */
	title: string
	/** For one thing out of many (a day of the calendar): the way back to what rests here. */
	onClose?(): void
	children: ReactNode
}

export function Rest({ title, onClose, children }: RestProps) {
	const { beside } = useTable()
	const desktop = useFrame() === "desktop"
	const place = desktop ? beside : null
	useLayoutEffect(() => {
		if (!place) return
		place.dataset.rest = ""
		return () => void delete place.dataset.rest
	}, [place])
	if (!place) return null
	return createPortal(
		<aside aria-label={title} className="table-card rest-card">
			<div className="flex min-w-0 flex-1 flex-col overflow-y-auto rounded-[inherit]">
				<header className="card-bar sticky top-0 z-10 flex h-(--header-height) shrink-0 items-center bg-background px-lg">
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
