// The one menu (native ActionDrawer): a ⋯, a value to pick, a plus with two doors. Its rows are written
// once. On the phone they rise from the thumb as a sheet that names what they act on; from 700 px
// they drop from the control as a menu, with arrow keys and typeahead.
// The label leads and the glyph trails; the chosen row has the green check instead of its glyph. A
// destructive row is always last in its section, in error ink (never a card of its own, as native).
// A row acts in the same tap that closes the menu, so it may open a file picker, or another sheet:
// that one rises while this one leaves, and focus ends in it, then back on the control.
import { type ComponentProps, cloneElement, type ReactElement, useState } from "react"
import { cn } from "../cn"
import { useDesktopFrame } from "../frame"
import { Icon } from "../icons/Icon"
import { Outlive } from "../presence"
import { Button, type ButtonProps } from "../primitives/button"
import {
	Drawer,
	DrawerClose,
	DrawerContent,
	DrawerDescription,
	DrawerGroup,
	DrawerHeader,
	DrawerTitle,
} from "../primitives/drawer"
import { AnchoredMenu, RowText } from "./AnchoredMenu"
import {
	type AdaptiveMenuProps,
	isChoice,
	keyOf,
	type MenuRow,
	type MenuShapeProps,
	ordered,
	useHanging,
} from "./menu-rows"

export type { AdaptiveMenuProps, MenuRow, MenuSection } from "./menu-rows"

export function AdaptiveMenu({ trigger, ...props }: AdaptiveMenuProps) {
	const desktop = useDesktopFrame()
	// Held here, above both shapes. In the app a room is drawn anew when the window crosses 700 px, so
	// a menu that is open then closes with it.
	const [own, setOwn] = useState(false)
	const open = props.open ?? own
	const onOpenChange = (next: boolean) => {
		setOwn(next)
		props.onOpenChange?.(next)
	}
	const shape = { ...props, open, onOpenChange }
	if (trigger)
		return (
			<WithTrigger
				key={String(desktop)}
				desktop={desktop}
				trigger={trigger as ReactElement<Control>}
				{...shape}
			/>
		)
	return desktop ? <AnchoredMenu {...shape} /> : <SheetMenu {...shape} />
}

type Control = Pick<
	ComponentProps<"button">,
	"aria-haspopup" | "aria-expanded" | "onMouseDown" | "onClick" | "onKeyDown"
> & { "data-open"?: "" }

/** The control alone, until its menu is first asked for: a list of hundreds has a ⋯ on every row, and
 *  a closed menu there is only its button. A mouse opens it on the way down, as menus do. */
function WithTrigger({
	desktop,
	trigger,
	...props
}: MenuShapeProps & { desktop: boolean; trigger: ReactElement<Control> }) {
	const { open } = props
	const [asked, setAsked] = useState(open)
	if (open && !asked) setAsked(true)
	const show = () => {
		if (!open) props.onOpenChange(true)
	}
	const Shape = desktop ? AnchoredMenu : SheetMenu
	return (
		<>
			{cloneElement(trigger, {
				"aria-haspopup": desktop ? "menu" : "dialog",
				"aria-expanded": open,
				"data-open": open ? "" : undefined,
				onClick: show,
				...(desktop && {
					onMouseDown: (event) => {
						if (event.button !== 0) return
						// The press must not take the focus back from the menu it opens.
						event.preventDefault()
						show()
					},
					onKeyDown: (event) => {
						if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return
						event.preventDefault()
						show()
					},
				}),
			})}
			{asked ? (
				<Outlive open={open}>
					<Shape {...props} />
				</Outlive>
			) : null}
		</>
	)
}

function SheetMenu(props: MenuShapeProps) {
	const { label, title = label, description, sections, open, onOpenChange } = props
	const { finalFocus } = useHanging(props)
	return (
		<Drawer open={open} onOpenChange={(next) => onOpenChange(next)}>
			<DrawerContent finalFocus={finalFocus}>
				<DrawerHeader>
					<DrawerTitle>
						{title === label ? null : <span className="sr-only">{label}, </span>}
						{title}
					</DrawerTitle>
					{description ? (
						<DrawerDescription className="tabular">{description}</DrawerDescription>
					) : null}
				</DrawerHeader>
				{sections.map((section) => (
					<DrawerGroup
						key={section.label ?? keyOf(section.rows[0] as MenuRow)}
						label={section.label}
						note={section.note}
					>
						{ordered(section.rows).map((row) => (
							<SheetRow key={keyOf(row)} row={row} choice={isChoice(section.rows)} />
						))}
					</DrawerGroup>
				))}
			</DrawerContent>
		</Drawer>
	)
}

function SheetRow({ row, choice }: { row: MenuRow; choice: boolean }) {
	const act: ButtonProps = {
		variant: "row",
		"aria-pressed": row.selected,
		className: cn("gap-md whitespace-normal", row.destructive && "text-error-ink"),
		onClick: () => {
			if (!(choice && row.selected)) row.onSelect()
		},
	}
	const glyph = row.destructive ? undefined : "text-label-secondary"
	const face = (
		<>
			<RowText row={row} />
			{row.selected ? (
				<Icon name="check" size="lg" className="text-affirmative-ink" />
			) : row.icon ? (
				<Icon name={row.icon} size="lg" className={glyph} />
			) : null}
		</>
	)
	if (row.stays) return <Button {...act}>{face}</Button>
	return <DrawerClose render={<Button {...act} />}>{face}</DrawerClose>
}
