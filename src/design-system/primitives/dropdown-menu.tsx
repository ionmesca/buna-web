// Buna dropdown menu: Base UI Menu on the floating card. Full-width rows (hover wash, highlight on
// muted), destructive rows in error ink, the chosen option marked by the green check (register 3:
// the mark on an unchanged ground). A control that opens a menu uses components/AdaptiveMenu, which
// is a sheet on the phone; this alone is for a right click.
import { Menu as MenuPrimitive } from "@base-ui/react/menu"
import type * as React from "react"
import { cn, type WithClassName } from "../cn"
import { Icon } from "../icons/Icon"
import { useOverlayOpen } from "../presence"
import { useFreshWhenHidden } from "../when-hidden"
import { FLOATING_SURFACE, MENU_ROW, POP_MOTION } from "./surfaces"

/** Mounted already open or held by `HoldOpen`, it still arrives and leaves (presence.tsx). */
function DropdownMenu(props: MenuPrimitive.Root.Props) {
	const presence = useOverlayOpen(props)
	const turn = useFreshWhenHidden(presence.open)
	return <MenuPrimitive.Root key={turn} data-slot="dropdown-menu" {...props} {...presence} />
}

/** Ties a trigger to a menu that is mounted apart from it, and later (AdaptiveMenu). */
const createDropdownMenuHandle = MenuPrimitive.createHandle
type DropdownMenuHandle = ReturnType<typeof createDropdownMenuHandle>

function DropdownMenuPortal(props: MenuPrimitive.Portal.Props) {
	return <MenuPrimitive.Portal data-slot="dropdown-menu-portal" {...props} />
}

function DropdownMenuTrigger(props: MenuPrimitive.Trigger.Props) {
	return <MenuPrimitive.Trigger data-slot="dropdown-menu-trigger" {...props} />
}

type DropdownMenuContentProps = WithClassName<MenuPrimitive.Popup.Props> &
	Pick<MenuPrimitive.Positioner.Props, "align" | "alignOffset" | "side" | "sideOffset" | "anchor">

function DropdownMenuContent({
	anchor,
	align = "start",
	alignOffset = 0,
	side = "bottom",
	sideOffset = 6,
	className,
	...props
}: DropdownMenuContentProps) {
	return (
		<MenuPrimitive.Portal>
			<MenuPrimitive.Positioner
				className="isolate z-50 outline-none"
				anchor={anchor}
				align={align}
				alignOffset={alignOffset}
				side={side}
				sideOffset={sideOffset}
				collisionPadding={16}
				// Beside the window's edge it moves over; it never jumps to the control's far end.
				collisionAvoidance={{ side: "flip", align: "shift" }}
			>
				<MenuPrimitive.Popup
					data-slot="dropdown-menu-content"
					className={cn(
						FLOATING_SURFACE,
						POP_MOTION,
						"flex max-h-(--available-height) min-w-56 flex-col overflow-y-auto p-xs",
						className,
					)}
					{...props}
				/>
			</MenuPrimitive.Positioner>
		</MenuPrimitive.Portal>
	)
}

function DropdownMenuGroup(props: MenuPrimitive.Group.Props) {
	return <MenuPrimitive.Group data-slot="dropdown-menu-group" {...props} />
}

function DropdownMenuLabel({ className, ...props }: WithClassName<MenuPrimitive.GroupLabel.Props>) {
	return (
		<MenuPrimitive.GroupLabel
			data-slot="dropdown-menu-label"
			className={cn("px-md pt-sm pb-xs text-group-label text-label-secondary", className)}
			{...props}
		/>
	)
}

function DropdownMenuItem({
	className,
	variant = "default",
	...props
}: WithClassName<MenuPrimitive.Item.Props> & { variant?: "default" | "destructive" }) {
	return (
		<MenuPrimitive.Item
			data-slot="dropdown-menu-item"
			data-variant={variant}
			className={cn(MENU_ROW, variant === "destructive" && "text-error-ink", className)}
			{...props}
		/>
	)
}

/** Trailing glyph slot: icons sit after the label, as in the native drawers. */
function DropdownMenuIcon({ className, ...props }: React.ComponentProps<"span">) {
	return (
		<span
			data-slot="dropdown-menu-icon"
			aria-hidden
			className={cn(
				"ml-auto flex shrink-0 text-label-secondary in-data-[variant=destructive]:text-error-ink",
				className,
			)}
			{...props}
		/>
	)
}

function DropdownMenuSub(props: MenuPrimitive.SubmenuRoot.Props) {
	return <MenuPrimitive.SubmenuRoot data-slot="dropdown-menu-sub" {...props} />
}

function DropdownMenuSubTrigger({
	className,
	children,
	...props
}: WithClassName<MenuPrimitive.SubmenuTrigger.Props>) {
	return (
		<MenuPrimitive.SubmenuTrigger
			data-slot="dropdown-menu-sub-trigger"
			className={cn(MENU_ROW, "data-popup-open:bg-muted", className)}
			{...props}
		>
			{children}
			<Icon name="chevronRight" className="ml-auto text-label-secondary" />
		</MenuPrimitive.SubmenuTrigger>
	)
}

function DropdownMenuSubContent({
	align = "start",
	alignOffset = -4,
	side = "right",
	sideOffset = 0,
	...props
}: DropdownMenuContentProps) {
	return (
		<DropdownMenuContent
			data-slot="dropdown-menu-sub-content"
			align={align}
			alignOffset={alignOffset}
			side={side}
			sideOffset={sideOffset}
			{...props}
		/>
	)
}

// The chosen mark is green (native selection mark), in the composed ink that also reads on the
// highlighted, muted row, where the fill green is 2.64:1 in dark.
const CHECK = "ml-auto flex shrink-0 text-affirmative-ink"

function DropdownMenuCheckboxItem({
	className,
	children,
	...props
}: WithClassName<MenuPrimitive.CheckboxItem.Props>) {
	return (
		<MenuPrimitive.CheckboxItem
			data-slot="dropdown-menu-checkbox-item"
			className={cn(MENU_ROW, className)}
			{...props}
		>
			{children}
			<MenuPrimitive.CheckboxItemIndicator className={CHECK}>
				<Icon name="check" />
			</MenuPrimitive.CheckboxItemIndicator>
		</MenuPrimitive.CheckboxItem>
	)
}

function DropdownMenuRadioGroup(props: MenuPrimitive.RadioGroup.Props) {
	return <MenuPrimitive.RadioGroup data-slot="dropdown-menu-radio-group" {...props} />
}

function DropdownMenuRadioItem({
	className,
	children,
	...props
}: WithClassName<MenuPrimitive.RadioItem.Props>) {
	return (
		<MenuPrimitive.RadioItem
			data-slot="dropdown-menu-radio-item"
			className={cn(MENU_ROW, className)}
			{...props}
		>
			{children}
			<MenuPrimitive.RadioItemIndicator className={CHECK}>
				<Icon name="check" />
			</MenuPrimitive.RadioItemIndicator>
		</MenuPrimitive.RadioItem>
	)
}

function DropdownMenuSeparator({
	className,
	...props
}: WithClassName<MenuPrimitive.Separator.Props>) {
	return (
		<MenuPrimitive.Separator
			data-slot="dropdown-menu-separator"
			className={cn("-mx-xs my-xs h-(--hairline) bg-separator", className)}
			{...props}
		/>
	)
}

function DropdownMenuShortcut({ className, ...props }: React.ComponentProps<"kbd">) {
	return (
		<kbd
			data-slot="dropdown-menu-shortcut"
			className={cn("ml-auto font-sans text-footnote text-label-secondary tabular", className)}
			{...props}
		/>
	)
}

export {
	createDropdownMenuHandle,
	DropdownMenu,
	DropdownMenuCheckboxItem,
	DropdownMenuContent,
	DropdownMenuGroup,
	type DropdownMenuHandle,
	DropdownMenuIcon,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuPortal,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuSeparator,
	DropdownMenuShortcut,
	DropdownMenuSub,
	DropdownMenuSubContent,
	DropdownMenuSubTrigger,
	DropdownMenuTrigger,
}
