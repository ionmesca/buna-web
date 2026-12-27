// Buna menu: UI SDK Menu on the floating card, from a control or from a right-click and a long press
// (native's `contextMenu`). Full-width rows (hover wash, highlight on muted), destructive rows in
// error ink, the chosen option marked by the green check (register 3: the mark on an unchanged
// ground). Screens use components/AdaptiveMenu (a sheet on the phone) and components/PointerMenu.
import {
	MenuCheckboxItem as CheckboxItem,
	MenuContent as Content,
	MenuContextTrigger as ContextTrigger,
	createMenuController,
	MenuGroupLabel as GroupLabel,
	MenuItemIndicator as Indicator,
	MenuItem as Item,
	type MenuController,
	MenuGroup,
	MenuItemIcon,
	MenuRadioGroup,
	MenuTrigger,
	MenuRadioItem as RadioItem,
	Menu as Root,
	MenuSeparator as Separator,
	MenuShortcut as Shortcut,
} from "@ui-sdk/react/menu"
import type { ComponentProps, ReactNode } from "react"
import { cn, type WithClassName } from "../cn"
import { Icon } from "../icons/Icon"
import { useOverlayOpen } from "../presence"
import { overPage } from "./over-page"
import { FLOATING_SURFACE, MENU_ROW, POP_MOTION } from "./surfaces"

/** What a Buna wrapper takes of a UI SDK part: plain class names and plain children. */
type Part<T extends React.ElementType> = Omit<WithClassName<ComponentProps<T>>, "children"> & {
	children?: ReactNode
}

/** Mounted already open or held by `HoldOpen`, it still arrives and leaves (presence.tsx). */
function Menu(props: ComponentProps<typeof Root>) {
	return <Root {...props} {...useOverlayOpen(props)} />
}

/** The area a right-click, a long press or the menu key opens the menu in. */
function MenuContextTrigger({ className, ...props }: Part<typeof ContextTrigger>) {
	return (
		<ContextTrigger
			className={cn("select-none [-webkit-touch-callout:none]", className)}
			{...props}
		/>
	)
}

function MenuContent({
	align = "start",
	side = "bottom",
	sideOffset = 6,
	className,
	...props
}: Part<typeof Content>) {
	return (
		<Content
			container={overPage()}
			align={align}
			side={side}
			sideOffset={sideOffset}
			collisionPadding={16}
			className={cn(
				FLOATING_SURFACE,
				POP_MOTION,
				"flex max-h-(--available-height) min-w-56 flex-col overflow-y-auto p-xs",
				className,
			)}
			{...props}
		/>
	)
}

function MenuGroupLabel({ className, ...props }: Part<typeof GroupLabel>) {
	return (
		<GroupLabel
			className={cn("px-md pt-sm pb-xs text-group-label text-label-secondary", className)}
			{...props}
		/>
	)
}

function MenuItem({ className, destructive, ...props }: Part<typeof Item>) {
	return (
		<Item
			destructive={destructive}
			className={cn("group/row", MENU_ROW, destructive && "text-error-ink", className)}
			{...props}
		/>
	)
}

/** Leading glyph slot: every row of a menu starts with one, or none does. */
function MenuIcon({ className, ...props }: Part<typeof MenuItemIcon>) {
	return (
		<MenuItemIcon
			className={cn(
				"flex w-5 shrink-0 justify-center text-label-secondary group-data-destructive/row:text-error-ink",
				className,
			)}
			{...props}
		/>
	)
}

/** The chosen mark is green (native selection mark), in the composed ink that also reads on the
 *  highlighted, muted row, where the fill green is 2.64:1 in dark. */
function Check() {
	return (
		<Indicator className="ml-auto flex shrink-0 text-affirmative-ink">
			<Icon name="check" />
		</Indicator>
	)
}

/** A row that is on, with the check after its words; one that is off is an act like the others. */
function MenuCheckboxItem({ className, children, ...props }: Part<typeof CheckboxItem>) {
	return (
		<CheckboxItem className={cn(MENU_ROW, className)} {...props}>
			{children}
			<Check />
		</CheckboxItem>
	)
}

function MenuRadioItem({ className, children, ...props }: Part<typeof RadioItem>) {
	return (
		<RadioItem className={cn(MENU_ROW, className)} {...props}>
			{children}
			<Check />
		</RadioItem>
	)
}

function MenuSeparator({ className, ...props }: Part<typeof Separator>) {
	return (
		<Separator className={cn("-mx-xs my-xs h-(--hairline) bg-separator", className)} {...props} />
	)
}

function MenuShortcut({ className, ...props }: Part<typeof Shortcut>) {
	return (
		<Shortcut
			className={cn("ml-auto font-sans text-footnote text-label-secondary tabular", className)}
			{...props}
		/>
	)
}

export {
	createMenuController,
	Menu,
	MenuCheckboxItem,
	MenuContent,
	MenuContextTrigger,
	type MenuController,
	MenuGroup,
	MenuGroupLabel,
	MenuIcon,
	MenuItem,
	MenuRadioGroup,
	MenuRadioItem,
	MenuSeparator,
	MenuShortcut,
	MenuTrigger,
}
