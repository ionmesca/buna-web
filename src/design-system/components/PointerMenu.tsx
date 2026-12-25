// A list's right-click and long-press menu (native's `contextMenu` on a card or a row): one menu for
// the whole list, however many things it draws. It opens where the pointer or the finger is, with
// the rows of the thing under it; the gaps between things keep the browser's own menu. Each thing
// says who it is with `data-menu-for`, and wears `data-menu-open` while its menu is up.
// Never the only home of a verb: the thing's ⋯ button carries the same rows.
import { Fragment, type ReactNode, type SyntheticEvent, useRef, useState } from "react"
import { Icon } from "../icons/Icon"
import {
	ContextMenu,
	ContextMenuCheckboxItem,
	ContextMenuContent,
	ContextMenuGroup,
	ContextMenuIcon,
	ContextMenuItem,
	ContextMenuLabel,
	ContextMenuSeparator,
	ContextMenuTrigger,
} from "../primitives/context-menu"
import { keyOf, type MenuRow, type MenuSection, ordered } from "./menu-rows"

/** What a press reports to Base UI's own handler, and how to keep it from acting. */
type Press = SyntheticEvent<HTMLElement> & { preventBaseUIHandler(): void }

export interface PointerMenuProps {
	/** The menu of the thing with this `data-menu-for`, asked for as it opens. No rows, no menu. */
	sectionsFor(id: string): readonly MenuSection[]
	children: ReactNode
	className?: string
}

export function PointerMenu({ sectionsFor, children, className }: PointerMenuProps) {
	const [sections, setSections] = useState<readonly MenuSection[]>([])
	const pressed = useRef<HTMLElement | null>(null)
	const mark = (on: boolean) => pressed.current?.toggleAttribute("data-menu-open", on)
	const aim = (event: Press) => {
		const target = event.target instanceof Element ? event.target : null
		const thing = target?.closest<HTMLElement>("[data-menu-for]")
		const rows = thing ? sectionsFor(thing.dataset.menuFor ?? "") : []
		if (!thing || rows.length === 0) {
			event.preventBaseUIHandler()
			// The list's own listener on the document would still hold the browser's menu back.
			event.stopPropagation()
			return
		}
		mark(false)
		pressed.current = thing
		setSections(rows)
	}
	return (
		<ContextMenu onOpenChange={mark}>
			<ContextMenuTrigger className={className} onContextMenu={aim} onTouchStart={aim}>
				{children}
			</ContextMenuTrigger>
			<ContextMenuContent className="min-w-56 max-w-80">
				{sections.map((section, index) => (
					<Fragment key={section.label ?? keyOf(section.rows[0] as MenuRow)}>
						{index > 0 ? <ContextMenuSeparator /> : null}
						<Rows section={section} />
					</Fragment>
				))}
			</ContextMenuContent>
		</ContextMenu>
	)
}

function Rows({ section }: { section: MenuSection }) {
	const rows = ordered(section.rows)
	return (
		<ContextMenuGroup>
			{section.label ? <ContextMenuLabel>{section.label}</ContextMenuLabel> : null}
			{rows.map((row, index) => (
				<Fragment key={keyOf(row)}>
					{row.destructive && index > 0 && !rows[index - 1]?.destructive ? (
						<ContextMenuSeparator />
					) : null}
					{row.selected === undefined ? (
						<ContextMenuItem
							variant={row.destructive ? "destructive" : "default"}
							onClick={() => row.onSelect()}
						>
							{row.label}
							{row.icon ? (
								<ContextMenuIcon>
									<Icon name={row.icon} />
								</ContextMenuIcon>
							) : null}
						</ContextMenuItem>
					) : (
						<ContextMenuCheckboxItem
							checked={row.selected}
							closeOnClick
							onClick={() => row.onSelect()}
						>
							{row.label}
						</ContextMenuCheckboxItem>
					)}
				</Fragment>
			))}
		</ContextMenuGroup>
	)
}
