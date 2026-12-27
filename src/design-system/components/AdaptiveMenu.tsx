// The one menu (native ActionDrawer): a ⋯, a value to pick, a plus with two doors. Its rows are written
// once. On the phone they rise from the thumb as a sheet that names what they act on; from 700 px
// they drop from the control as a menu, with arrow keys and typeahead.
// The glyph leads and the label follows; the chosen row has the green check at its end. A destructive
// row is always last in its section, in error ink (never a card of its own, as native).
// A row acts in the same tap that closes the menu, so it may open a file picker, or another sheet:
// that one rises while this one leaves, and focus ends in it, then back on the control.
import { type ComponentProps, cloneElement, type ReactElement, useId, useState } from "react"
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
	DrawerHeader,
	DrawerTitle,
} from "../primitives/drawer"
import { useClosedWhenHidden } from "../when-hidden"
import { AnchoredMenu, RowMark, RowText } from "./AnchoredMenu"
import {
	type AdaptiveMenuProps,
	isChoice,
	keyOf,
	type MenuRow,
	type MenuSection,
	type MenuShapeProps,
	opensMenu,
	ordered,
	useHanging,
} from "./menu-rows"

export type { AdaptiveMenuProps, MenuRow, MenuSection } from "./menu-rows"

export function AdaptiveMenu({ trigger, ...props }: AdaptiveMenuProps) {
	const desktop = useDesktopFrame()
	// Held here, above both shapes. In the app a room is drawn anew when the window crosses 700 px, so
	// a menu that is open then closes with it.
	const [own, setOwn] = useState(false)
	useClosedWhenHidden(setOwn)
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

type Control = Pick<ComponentProps<"button">, "aria-haspopup" | "aria-expanded"> &
	ReturnType<typeof opensMenu> & { "data-open"?: "" }

/** The control alone, until its menu is first asked for: a list of hundreds has a ⋯ on every row, and
 *  a closed menu there is only its button. */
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
				...opensMenu(desktop, show),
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
	const { label, title = label, description, picture, sections, open, onOpenChange } = props
	const { finalFocus } = useHanging(props)
	return (
		<Drawer open={open} onOpenChange={(next) => onOpenChange(next)}>
			<DrawerContent floating finalFocus={finalFocus}>
				<DrawerHeader close={false} className="px-sm pt-sm">
					<div className="flex items-center gap-md">
						{picture}
						<div className="flex min-w-0 flex-col gap-0.5">
							<DrawerTitle className="text-heading">
								{title === label ? null : <span className="sr-only">{label}, </span>}
								{title}
							</DrawerTitle>
							{description ? (
								<DrawerDescription className="tabular">{description}</DrawerDescription>
							) : null}
						</div>
					</div>
				</DrawerHeader>
				<div className="flex flex-col divide-y divide-divider">
					{sections.map((section) => (
						<SheetSection key={section.label ?? keyOf(section.rows[0] as MenuRow)} {...section} />
					))}
				</div>
			</DrawerContent>
		</Drawer>
	)
}

function SheetSection(section: MenuSection) {
	const { label, note, many, rows } = section
	const id = useId()
	return (
		<section
			aria-labelledby={label ? id : undefined}
			className="flex flex-col py-sm first:pt-0 last:pb-0"
		>
			{label ? (
				<h3 id={id} className="px-sm pt-sm pb-xs text-subtitle text-label-secondary">
					{label}
				</h3>
			) : null}
			{ordered(rows).map((row) => (
				<SheetRow
					key={keyOf(row)}
					row={many ? { ...row, stays: true } : row}
					choice={isChoice(section)}
				/>
			))}
			{note ? <p className="px-sm py-sm text-caption text-label-secondary">{note}</p> : null}
		</section>
	)
}

function SheetRow({ row, choice }: { row: MenuRow; choice: boolean }) {
	const act: ButtonProps = {
		variant: "row",
		"aria-pressed": row.selected,
		className: cn(
			"min-h-14 justify-start gap-lg whitespace-normal rounded-row! px-sm",
			row.destructive && "text-error-ink",
		),
		onClick: () => {
			if (!(choice && row.selected)) row.onSelect()
		},
	}
	const face = (
		<>
			{row.icon || row.sign ? (
				<span
					className={cn(
						"flex w-6 shrink-0 justify-center",
						row.destructive ? undefined : "text-label-secondary",
					)}
				>
					<RowMark row={row} size="lg" />
				</span>
			) : null}
			<RowText row={row} />
			{row.selected ? (
				<Icon name="check" size="lg" className="ml-auto text-affirmative-ink" />
			) : null}
		</>
	)
	if (row.stays) return <Button {...act}>{face}</Button>
	return <DrawerClose render={<Button {...act} />}>{face}</DrawerClose>
}
