// Buna context menu: Base UI ContextMenu (right-click, a long press on touch, the keyboard's menu
// key) on the same floating card as the dropdown menu. Native's long-press `contextMenu` on a row:
// the row's secondary verbs without standing chrome. Rows, destructive ink and the check mark are
// the dropdown's recipes, so the two menus cannot drift. Opens from the pointer, scaling from it.
import { ContextMenu as ContextMenuPrimitive } from "@base-ui/react/context-menu"
import type * as React from "react"
import { createContext, useContext, useState } from "react"
import { cn, type WithClassName } from "../cn"
import { Icon } from "../icons/Icon"
import { useFreshWhenHidden, useOwnOpen } from "../when-hidden"
import { FLOATING_SURFACE, MENU_ROW, POP_MOTION } from "./surfaces"

/** Its screen was hidden with it open: the popup goes unseen, until the menu is next asked for. Only
 *  the popup, not the root as in the other overlays: what this menu is for can be a whole list. */
const GoneContext = createContext(false)

function ContextMenu(props: ContextMenuPrimitive.Root.Props) {
	const own = useOwnOpen(props)
	const turn = useFreshWhenHidden(own.open)
	const [asked, setAsked] = useState(turn)
	if (own.open && asked !== turn) setAsked(turn)
	return (
		<GoneContext value={!own.open && asked !== turn}>
			<ContextMenuPrimitive.Root data-slot="context-menu" {...props} {...own} />
		</GoneContext>
	)
}

/** The finger that opened the menu lifts, and the browser would send the mouse press and the click it
 *  stands for: they would close the menu again, or press what is under it. */
function keepOpenOnLift(event: React.TouchEvent<HTMLElement>) {
	if (event.currentTarget.hasAttribute("data-popup-open") && event.cancelable)
		event.preventDefault()
}

function ContextMenuTrigger({
	className,
	...props
}: WithClassName<ContextMenuPrimitive.Trigger.Props>) {
	return (
		<ContextMenuPrimitive.Trigger
			data-slot="context-menu-trigger"
			className={cn("select-none [-webkit-touch-callout:none]", className)}
			onTouchEnd={keepOpenOnLift}
			{...props}
		/>
	)
}

type ContextMenuContentProps = WithClassName<ContextMenuPrimitive.Popup.Props> &
	Pick<ContextMenuPrimitive.Positioner.Props, "align" | "alignOffset" | "side" | "sideOffset">

function ContextMenuContent({
	align = "start",
	alignOffset = 4,
	side = "right",
	sideOffset = 0,
	className,
	...props
}: ContextMenuContentProps) {
	if (useContext(GoneContext)) return null
	return (
		<ContextMenuPrimitive.Portal>
			<ContextMenuPrimitive.Positioner
				className="isolate z-50 outline-none"
				align={align}
				alignOffset={alignOffset}
				side={side}
				sideOffset={sideOffset}
				collisionPadding={16}
			>
				<ContextMenuPrimitive.Popup
					data-slot="context-menu-content"
					className={cn(
						FLOATING_SURFACE,
						POP_MOTION,
						"flex max-h-(--available-height) min-w-48 flex-col overflow-y-auto p-xs",
						className,
					)}
					{...props}
				/>
			</ContextMenuPrimitive.Positioner>
		</ContextMenuPrimitive.Portal>
	)
}

function ContextMenuGroup(props: ContextMenuPrimitive.Group.Props) {
	return <ContextMenuPrimitive.Group data-slot="context-menu-group" {...props} />
}

function ContextMenuLabel({
	className,
	...props
}: WithClassName<ContextMenuPrimitive.GroupLabel.Props>) {
	return (
		<ContextMenuPrimitive.GroupLabel
			data-slot="context-menu-label"
			className={cn("px-md pt-sm pb-xs text-group-label text-label-secondary", className)}
			{...props}
		/>
	)
}

function ContextMenuItem({
	className,
	variant = "default",
	...props
}: WithClassName<ContextMenuPrimitive.Item.Props> & { variant?: "default" | "destructive" }) {
	return (
		<ContextMenuPrimitive.Item
			data-slot="context-menu-item"
			data-variant={variant}
			className={cn(MENU_ROW, variant === "destructive" && "text-error-ink", className)}
			{...props}
		/>
	)
}

/** Trailing glyph slot: icons sit after the label, as in the native menus. */
function ContextMenuIcon({ className, ...props }: React.ComponentProps<"span">) {
	return (
		<span
			data-slot="context-menu-icon"
			aria-hidden
			className={cn(
				"ml-auto flex shrink-0 text-label-secondary in-data-[variant=destructive]:text-error-ink",
				className,
			)}
			{...props}
		/>
	)
}

// The chosen mark is green (native selection mark), in the composed ink that also reads on the
// highlighted, muted row, where the fill green is 2.64:1 in dark.
const CHECK = "ml-auto flex shrink-0 text-affirmative-ink"

function ContextMenuRadioGroup(props: ContextMenuPrimitive.RadioGroup.Props) {
	return <ContextMenuPrimitive.RadioGroup data-slot="context-menu-radio-group" {...props} />
}

function ContextMenuRadioItem({
	className,
	children,
	...props
}: WithClassName<ContextMenuPrimitive.RadioItem.Props>) {
	return (
		<ContextMenuPrimitive.RadioItem
			data-slot="context-menu-radio-item"
			className={cn(MENU_ROW, className)}
			{...props}
		>
			{children}
			<ContextMenuPrimitive.RadioItemIndicator className={CHECK}>
				<Icon name="check" />
			</ContextMenuPrimitive.RadioItemIndicator>
		</ContextMenuPrimitive.RadioItem>
	)
}

/** A row that is on, with the check after its words; one that is off is an act like the others. */
function ContextMenuCheckboxItem({
	className,
	children,
	...props
}: WithClassName<ContextMenuPrimitive.CheckboxItem.Props>) {
	return (
		<ContextMenuPrimitive.CheckboxItem
			data-slot="context-menu-checkbox-item"
			className={cn(MENU_ROW, className)}
			{...props}
		>
			{children}
			<ContextMenuPrimitive.CheckboxItemIndicator className={CHECK}>
				<Icon name="check" />
			</ContextMenuPrimitive.CheckboxItemIndicator>
		</ContextMenuPrimitive.CheckboxItem>
	)
}

function ContextMenuSeparator({
	className,
	...props
}: WithClassName<ContextMenuPrimitive.Separator.Props>) {
	return (
		<ContextMenuPrimitive.Separator
			data-slot="context-menu-separator"
			className={cn("-mx-xs my-xs h-(--hairline) bg-separator", className)}
			{...props}
		/>
	)
}

export {
	ContextMenu,
	ContextMenuCheckboxItem,
	ContextMenuContent,
	ContextMenuGroup,
	ContextMenuIcon,
	ContextMenuItem,
	ContextMenuLabel,
	ContextMenuRadioGroup,
	ContextMenuRadioItem,
	ContextMenuSeparator,
	ContextMenuTrigger,
}
