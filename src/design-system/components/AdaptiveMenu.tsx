// The one menu (native ActionDrawer): a ⋯, a value to pick, a plus with two doors. Its rows are written
// once. On the phone they rise from the thumb as a sheet that names what they act on; from 700 px
// they drop from the control as a menu, with arrow keys and typeahead.
// The label leads and the glyph trails; the chosen row has the green check instead of its glyph. A
// destructive row is always last in its section, in error ink (never a card of its own, as native).
// A row acts in the same tap that closes the menu, so it may open a file picker, or another sheet:
// that one rises while this one leaves, and focus ends in it, then back on the control.
import { type ReactElement, useLayoutEffect, useState } from "react"
import { cn } from "../cn"
import { useDesktopFrame } from "../frame"
import { Icon } from "../icons/Icon"
import { Outlive } from "../presence"
import { Button, type ButtonProps } from "../primitives/button"
import {
	createDrawerHandle,
	Drawer,
	DrawerClose,
	DrawerContent,
	DrawerDescription,
	DrawerGroup,
	type DrawerHandle,
	DrawerHeader,
	DrawerTitle,
	DrawerTrigger,
} from "../primitives/drawer"
import { createDropdownMenuHandle, DropdownMenuTrigger } from "../primitives/dropdown-menu"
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

export function AdaptiveMenu(props: AdaptiveMenuProps) {
	const desktop = useDesktopFrame()
	// Held here, above both shapes. In the app a room is drawn anew when the window crosses 700 px, so
	// a menu that is open then closes with it.
	const [own, setOwn] = useState(false)
	// A screen kept between visits (shell/kept.tsx) is hidden with what is open on it: a menu that
	// opened from its own trigger closes as it goes, so a return finds it closed, as on a new screen.
	useLayoutEffect(() => () => setOwn(false), [])
	const open = props.open ?? own
	const onOpenChange = (next: boolean) => {
		setOwn(next)
		props.onOpenChange?.(next)
	}
	const shape = { ...props, open, onOpenChange }
	if (props.trigger)
		return (
			<WithTrigger key={String(desktop)} desktop={desktop} trigger={props.trigger} {...shape} />
		)
	return desktop ? <AnchoredMenu {...shape} /> : <SheetMenu {...shape} />
}

/** The control alone, until it is first pressed or focused: a list of hundreds has a ⋯ on every row,
 *  and a closed menu there is only its button. The control itself never changes, so the press or the
 *  key that brings the menu in also opens it. */
function WithTrigger({
	desktop,
	trigger,
	...props
}: MenuShapeProps & { desktop: boolean; trigger: ReactElement }) {
	const [wanted, setWanted] = useState(props.open)
	const [link] = useState(() =>
		desktop
			? { Trigger: DropdownMenuTrigger, Shape: AnchoredMenu, handle: createDropdownMenuHandle() }
			: { Trigger: DrawerTrigger, Shape: SheetMenu, handle: createDrawerHandle() },
	)
	const Trigger = link.Trigger as typeof DropdownMenuTrigger
	const want = () => setWanted(true)
	return (
		<>
			<Trigger
				handle={link.handle as ReturnType<typeof createDropdownMenuHandle>}
				render={trigger}
				aria-expanded={props.open}
				onPointerDown={want}
				onFocus={want}
				// Pressed by code or by a screen reader, with no pointer and no focus before it.
				onClick={() => {
					if (wanted) return
					want()
					props.onOpenChange(true)
				}}
			/>
			{wanted || props.open ? (
				<Outlive open={props.open}>
					<link.Shape {...props} trigger={trigger} handle={link.handle as never} />
				</Outlive>
			) : null}
		</>
	)
}

function SheetMenu(props: MenuShapeProps & { handle?: DrawerHandle }) {
	const { label, title = label, description, sections, open, onOpenChange, handle } = props
	const { finalFocus } = useHanging(props)
	return (
		<Drawer open={open} onOpenChange={(next) => onOpenChange(next)} handle={handle}>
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
