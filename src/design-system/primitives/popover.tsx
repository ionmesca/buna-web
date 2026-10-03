// Buna popover: Base UI Popover on the floating card (hairline + pop shadow), scaling from its
// trigger. Desktop only by habit: on the phone, consequence goes in a Drawer (DESIGN.md › Menus).
import { Popover as PopoverPrimitive } from "@base-ui/react/popover"
import type * as React from "react"
import { cn, type WithClassName } from "../cn"
import { FLOATING_SURFACE, POP_MOTION, SHEET_DESCRIPTION } from "./surfaces"

function Popover(props: PopoverPrimitive.Root.Props) {
	return <PopoverPrimitive.Root data-slot="popover" {...props} />
}

function PopoverTrigger(props: PopoverPrimitive.Trigger.Props) {
	return <PopoverPrimitive.Trigger data-slot="popover-trigger" {...props} />
}

type PopoverContentProps = WithClassName<PopoverPrimitive.Popup.Props> &
	Pick<PopoverPrimitive.Positioner.Props, "align" | "alignOffset" | "side" | "sideOffset">

function PopoverContent({
	className,
	align = "center",
	alignOffset = 0,
	side = "bottom",
	sideOffset = 6,
	...props
}: PopoverContentProps) {
	return (
		<PopoverPrimitive.Portal>
			<PopoverPrimitive.Positioner
				align={align}
				alignOffset={alignOffset}
				side={side}
				sideOffset={sideOffset}
				collisionPadding={16}
				className="isolate z-50"
			>
				<PopoverPrimitive.Popup
					data-slot="popover-content"
					className={cn(
						FLOATING_SURFACE,
						POP_MOTION,
						"flex w-72 max-w-(--available-width) flex-col gap-sm rounded-card p-lg",
						className,
					)}
					{...props}
				/>
			</PopoverPrimitive.Positioner>
		</PopoverPrimitive.Portal>
	)
}

function PopoverHeader({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div data-slot="popover-header" className={cn("flex flex-col gap-xs", className)} {...props} />
	)
}

function PopoverTitle({ className, ...props }: WithClassName<PopoverPrimitive.Title.Props>) {
	return (
		<PopoverPrimitive.Title
			data-slot="popover-title"
			className={cn("text-subtitle-strong text-label-primary", className)}
			{...props}
		/>
	)
}

function PopoverDescription({
	className,
	...props
}: WithClassName<PopoverPrimitive.Description.Props>) {
	return (
		<PopoverPrimitive.Description
			data-slot="popover-description"
			className={cn(SHEET_DESCRIPTION, className)}
			{...props}
		/>
	)
}

export { Popover, PopoverContent, PopoverDescription, PopoverHeader, PopoverTitle, PopoverTrigger }
