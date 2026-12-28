// A menu's rows as its caller writes them, and what its two shapes (the phone's sheet in
// AdaptiveMenu, the desktop's AnchoredMenu) read off them.
import type { KeyboardEvent, MouseEvent, ReactElement, ReactNode } from "react"
import type { IconName } from "../icons/Icon"
import { backTo, useOpener } from "../primitives/opener"

export interface MenuRow {
	/** Also the row's identity, unless `key` is given. */
	label: string
	key?: string
	/** A quiet second line, when the label is a choice that needs one more word. All rows or none. */
	detail?: string
	/** What the row is, before its words. All rows of a menu or none. */
	icon?: IconName
	/** The same place, for what has a sign of its own (g, oz). */
	sign?: string
	/** The same place, for a thing with a cut-out of its own (an egg): the picture's address. */
	picture?: string
	/** A choice, and whether it is the current one. A section whose rows all say so is a single
	 *  choice; a row on its own is something that is on. Left out, the row is an action. */
	selected?: boolean
	destructive?: boolean
	/** The menu stays for another go (Add 1 minute). */
	stays?: boolean
	/** Runs inside the tap. Not called for the choice already made. */
	onSelect(): void
}

export interface MenuSection {
	/** Only when the menu mixes two subjects (This meal, Recipe). */
	label?: string
	/** One quiet line under the rows. */
	note?: string
	/** The rows are on or off each by itself, and the menu stays for the next one (what to show). */
	many?: boolean
	rows: readonly MenuRow[]
}

export interface AdaptiveMenuProps {
	/** What the menu is, for a screen reader, and its title on the phone. */
	label: string
	/** The phone's title when it should name the thing instead (a person, a recipe). */
	title?: string
	/** Whose menu it is, before the title (a person's picture). */
	picture?: ReactNode
	/** The line under the title: how it stands, what happened. The desktop menu opens with both. */
	description?: string
	sections: readonly MenuSection[]
	/** The control that opens it. Without one, the caller says when it is `open`, and the menu hangs
	 *  from whatever was pressed. */
	trigger?: ReactElement
	open?: boolean
	onOpenChange?(open: boolean): void
	/** Desktop: where the menu sits on its control. */
	side?: "top" | "bottom"
	align?: "start" | "center" | "end"
	alignOffset?: number
}

/** What the two shapes take: the same menu, its open state held above them. */
export type MenuShapeProps = Omit<AdaptiveMenuProps, "trigger"> & {
	open: boolean
	onOpenChange(open: boolean): void
}

/** It starts with a mark: all rows of a menu do, or none. */
export const marked = (row: MenuRow) => row.icon ?? row.sign ?? row.picture

export const keyOf = (row: MenuRow) => row.key ?? row.label

/** Every row says whether it is chosen: one of them is. */
export const isChoice = ({ rows, many }: Pick<MenuSection, "rows" | "many">) =>
	!many && rows.every((row) => row.selected !== undefined)

export const ordered = (rows: readonly MenuRow[]) => [
	...rows.filter((row) => !row.destructive),
	...rows.filter((row) => row.destructive),
]

/** The control whose open menu the press under way is putting away: that same press must not open it
 *  again. */
let closing: HTMLElement | null = null

/** Held this long, a press on the control is on its way to a row; let go sooner, it only opened the menu. */
const DRAG_MS = 250

/** Press, drag to a row, let go: the row runs, as in the system's menus. */
function runWhereLetGo(down: MouseEvent) {
	document.addEventListener(
		"mouseup",
		(up) => {
			const row = up.target instanceof Element ? up.target.closest("[role^=menuitem]") : null
			if (row instanceof HTMLElement && up.timeStamp - down.timeStamp > DRAG_MS) row.click()
		},
		{ once: true, capture: true },
	)
}

/** What makes a control open a menu: a press, and on the desktop already its way down, as menus do,
 *  and an arrow key. `show` also hears the click that ends a press. */
export const opensMenu = (desktop: boolean, show: (control: HTMLElement) => void) => ({
	onClick: (event: MouseEvent<HTMLElement>) => {
		const closes = closing === event.currentTarget
		closing = null
		if (!closes) show(event.currentTarget)
	},
	...(desktop && {
		onMouseDown: (event: MouseEvent<HTMLElement>) => {
			const control = event.currentTarget
			closing = control.getAttribute("aria-expanded") === "true" ? control : null
			if (closing) return
			// Once the browser has given the control its focus: a menu that opened before that would lose
			// it again, and a focus the pointer never had draws a ring on whatever gets it next.
			if (event.button !== 0) return
			setTimeout(() => show(control))
			runWhereLetGo(event)
		},
		onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
			if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return
			event.preventDefault()
			show(event.currentTarget)
		},
	}),
})

/** The control a menu hangs from, which also gets focus back. */
export function useHanging({ open }: MenuShapeProps) {
	const pressed = useOpener(open)
	return {
		anchor: pressed.current,
		finalFocus: backTo(pressed),
	}
}
