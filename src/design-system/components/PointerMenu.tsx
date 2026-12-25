// A list's right-click and long-press menu (native's `contextMenu` on a card or a row): one menu for
// the whole list, however many things it draws. It opens where the pointer or the finger is, with
// the rows of the thing under it; the gaps between things keep the browser's own menu. Each thing
// says who it is with `data-menu-for`, and wears `data-menu-open` while its menu is up.
// Never the only home of a verb: the thing's ⋯ button carries the same rows.
import { Fragment, type ReactNode, useRef, useState } from "react"
import { Icon } from "../icons/Icon"
import {
	Menu,
	MenuCheckboxItem,
	MenuContent,
	MenuContextTrigger,
	MenuGroup,
	MenuGroupLabel,
	MenuIcon,
	MenuItem,
	MenuSeparator,
} from "../primitives/menu"
import { keyOf, type MenuRow, type MenuSection, ordered } from "./menu-rows"

export interface PointerMenuProps {
	/** The menu of the thing with this `data-menu-for`, asked for as it opens. No rows, no menu. */
	sectionsFor(id: string): readonly MenuSection[]
	children: ReactNode
	className?: string
}

/** The thing a press on the list landed on. */
const thingAt = (target: EventTarget | null | undefined) =>
	target instanceof Element ? target.closest<HTMLElement>("[data-menu-for]") : null

export function PointerMenu({ sectionsFor, children, className }: PointerMenuProps) {
	const [sections, setSections] = useState<readonly MenuSection[]>([])
	const pressed = useRef<HTMLElement | null>(null)
	const mark = (on: boolean) => pressed.current?.toggleAttribute("data-menu-open", on)
	const rowsOf = (thing: HTMLElement | null) =>
		thing ? sectionsFor(thing.dataset.menuFor ?? "") : []
	return (
		<Menu
			onOpenChange={(open, details) => {
				if (!open) return mark(false)
				const thing = thingAt(details.event?.target)
				const rows = rowsOf(thing)
				if (rows.length === 0) return details.cancel()
				mark(false)
				pressed.current = thing
				mark(true)
				setSections(rows)
			}}
		>
			<MenuContextTrigger
				className={className}
				// A gap between things: the menu never hears of it, and the browser shows its own.
				onContextMenuCapture={(event) => {
					if (rowsOf(thingAt(event.target)).length === 0) event.stopPropagation()
				}}
			>
				{children}
			</MenuContextTrigger>
			<MenuContent className="min-w-56 max-w-80">
				{sections.map((section, index) => (
					<Fragment key={section.label ?? keyOf(section.rows[0] as MenuRow)}>
						{index > 0 ? <MenuSeparator /> : null}
						<Rows section={section} />
					</Fragment>
				))}
			</MenuContent>
		</Menu>
	)
}

function Rows({ section }: { section: MenuSection }) {
	const rows = ordered(section.rows)
	return (
		<MenuGroup>
			{section.label ? <MenuGroupLabel>{section.label}</MenuGroupLabel> : null}
			{rows.map((row, index) => (
				<Fragment key={keyOf(row)}>
					{row.destructive && index > 0 && !rows[index - 1]?.destructive ? <MenuSeparator /> : null}
					{row.selected === undefined ? (
						<MenuItem destructive={row.destructive} onSelect={() => row.onSelect()}>
							{row.label}
							{row.icon ? (
								<MenuIcon>
									<Icon name={row.icon} />
								</MenuIcon>
							) : null}
						</MenuItem>
					) : (
						<MenuCheckboxItem
							value={keyOf(row)}
							checked={row.selected}
							closeOnSelect
							onCheckedChange={() => row.onSelect()}
						>
							{row.label}
						</MenuCheckboxItem>
					)}
				</Fragment>
			))}
		</MenuGroup>
	)
}
