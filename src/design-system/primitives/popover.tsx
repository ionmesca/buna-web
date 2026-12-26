// Buna popover: UI SDK Popover on the floating card (hairline + pop shadow), scaling from its
// trigger. Desktop only by habit: on the phone, consequence goes in a Drawer (DESIGN.md › Menus).
import {
	PopoverContent as Content,
	PopoverDescription as Description,
	Popover,
	PopoverTrigger,
	PopoverTitle as Title,
} from "@ui-sdk/react/popover"
import type { ComponentProps } from "react"
import { cn, type WithClassName } from "../cn"
import { overPage } from "./over-page"
import { FLOATING_SURFACE, POP_MOTION, SHEET_DESCRIPTION } from "./surfaces"

function PopoverContent({
	className,
	align = "center",
	side = "bottom",
	sideOffset = 6,
	...props
}: WithClassName<ComponentProps<typeof Content>>) {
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
				"flex w-72 max-w-(--available-width) flex-col gap-sm rounded-card p-lg",
				className,
			)}
			{...props}
		/>
	)
}

function PopoverHeader({ className, ...props }: ComponentProps<"div">) {
	return (
		<div data-slot="popover-header" className={cn("flex flex-col gap-xs", className)} {...props} />
	)
}

function PopoverTitle({ className, ...props }: WithClassName<ComponentProps<typeof Title>>) {
	return <Title className={cn("text-subtitle-strong text-label-primary", className)} {...props} />
}

function PopoverDescription({
	className,
	...props
}: WithClassName<ComponentProps<typeof Description>>) {
	return <Description className={cn(SHEET_DESCRIPTION, className)} {...props} />
}

export { Popover, PopoverContent, PopoverDescription, PopoverHeader, PopoverTitle, PopoverTrigger }
