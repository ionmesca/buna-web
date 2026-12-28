// A list's right-click and long-press menu (native's `contextMenu` on a card or a row): one menu for
// the whole list, however many things it draws. It opens where the pointer or the finger is, with
// the rows of the thing under it; the gaps between things keep the browser's own menu. Each thing
// says who it is with `data-menu-for`, and wears `data-menu-open` while its menu is up.
// Never the only home of a verb: the thing's ⋯ button carries the same rows.
import {
	type ComponentProps,
	Fragment,
	type ReactNode,
	useLayoutEffect,
	useRef,
	useState,
} from "react"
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
import { useFreshWhenHidden, useOwnOpen } from "../when-hidden"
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

type OpenDetails = Parameters<NonNullable<ComponentProps<typeof Menu>["onOpenChange"]>>[1]

export function PointerMenu({ sectionsFor, children, className }: PointerMenuProps) {
	const [sections, setSections] = useState<readonly MenuSection[]>([])
	const pressed = useRef<HTMLElement | null>(null)
	/** The press under way has opened the menu, so the click its lift makes is no tap on the thing.
	 * One click, and only while the menu is up: no other click is ever taken. */
	const spent = useRef(false)
	const mark = (on: boolean) => pressed.current?.toggleAttribute("data-menu-open", on)
	const rowsOf = (thing: HTMLElement | null) =>
		thing ? sectionsFor(thing.dataset.menuFor ?? "") : []
	/** The menu is the pressed thing's from here on. False where there is nothing to offer. */
	const aim = (target: EventTarget | null | undefined) => {
		const thing = thingAt(target)
		const rows = rowsOf(thing)
		if (rows.length === 0) return false
		mark(false)
		pressed.current = thing
		mark(true)
		spent.current = true
		setSections(rows)
		return true
	}
	const rest = () => {
		spent.current = false
		mark(false)
	}
	const own = useOwnOpen<OpenDetails>({
		onOpenChange: (open, details) => {
			if (!open) rest()
			else if (!aim(details.event?.target)) details.cancel()
		},
	})
	// Its screen was hidden with it open: the popup goes unseen, until the menu is next asked for. Only
	// the popup, not the root as in the other overlays: that would draw the whole list anew.
	const turn = useFreshWhenHidden(own.open)
	const [asked, setAsked] = useState(turn)
	if (own.open && asked !== turn) setAsked(turn)
	const gone = !own.open && asked !== turn
	useLayoutEffect(() => () => pressed.current?.removeAttribute("data-menu-open"), [])
	return (
		<Menu {...own}>
			<MenuContextTrigger
				className={className}
				onPointerDownCapture={() => {
					spent.current = false
				}}
				// UI SDK takes the lift's click only if it comes at once; a busy phone sends it later.
				onClickCapture={(event) => {
					if (!spent.current || event.detail === 0) return
					spent.current = false
					event.preventDefault()
					event.stopPropagation()
				}}
				// Aimed on its way down: a right-click on another thing moves an open menu there without
				// closing it, so `onOpenChange` never says so. In a gap between things the menu never hears
				// of it, and the browser shows its own.
				onContextMenuCapture={(event) => {
					if (!aim(event.target)) event.stopPropagation()
				}}
			>
				{children}
			</MenuContextTrigger>
			{gone ? null : (
				<MenuContent className="min-w-56 max-w-80">
					{sections.map((section, index) => (
						<Fragment key={section.label ?? keyOf(section.rows[0] as MenuRow)}>
							{index > 0 ? <MenuSeparator /> : null}
							<Rows section={section} />
						</Fragment>
					))}
				</MenuContent>
			)}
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
							{row.icon ? (
								<MenuIcon>
									<Icon name={row.icon} />
								</MenuIcon>
							) : null}
							{row.label}
						</MenuItem>
					) : (
						<MenuCheckboxItem
							value={keyOf(row)}
							checked={row.selected}
							closeOnSelect
							onCheckedChange={() => row.onSelect()}
						>
							{row.icon ? (
								<MenuIcon>
									<Icon name={row.icon} />
								</MenuIcon>
							) : null}
							{row.label}
						</MenuCheckboxItem>
					)}
				</Fragment>
			))}
		</MenuGroup>
	)
}
