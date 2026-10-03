// Buna tooltip: Base UI Tooltip. Ink capsule (tooltip-bg / tooltip-fg), caption type, no arrow.
// One shared Provider: 450 ms to the first tooltip, then neighbours open instantly (`data-instant`).
// Screens render no tooltips on touch layouts (scout motion.md §4.3).
import { Tooltip as TooltipPrimitive } from "@base-ui/react/tooltip"
import { cn, type WithClassName } from "../cn"

function TooltipProvider({
	delay = 450,
	closeDelay = 0,
	timeout = 400,
	...props
}: TooltipPrimitive.Provider.Props) {
	return (
		<TooltipPrimitive.Provider
			data-slot="tooltip-provider"
			delay={delay}
			closeDelay={closeDelay}
			timeout={timeout}
			{...props}
		/>
	)
}

function Tooltip(props: TooltipPrimitive.Root.Props) {
	return <TooltipPrimitive.Root data-slot="tooltip" {...props} />
}

function TooltipTrigger(props: TooltipPrimitive.Trigger.Props) {
	return <TooltipPrimitive.Trigger data-slot="tooltip-trigger" {...props} />
}

type TooltipContentProps = WithClassName<TooltipPrimitive.Popup.Props> &
	Pick<TooltipPrimitive.Positioner.Props, "align" | "alignOffset" | "side" | "sideOffset">

function TooltipContent({
	className,
	side = "top",
	sideOffset = 6,
	align = "center",
	alignOffset = 0,
	...props
}: TooltipContentProps) {
	return (
		<TooltipPrimitive.Portal>
			<TooltipPrimitive.Positioner
				align={align}
				alignOffset={alignOffset}
				side={side}
				sideOffset={sideOffset}
				collisionPadding={8}
				className="isolate z-50"
			>
				<TooltipPrimitive.Popup
					data-slot="tooltip-content"
					className={cn(
						"inline-flex w-fit max-w-xs items-center gap-xs rounded-chip bg-tooltip-bg px-sm py-xs",
						"text-caption text-tooltip-fg",
						"origin-(--transform-origin) transition-[opacity,scale] duration-(--dur-tooltip) ease-out",
						"data-starting-style:scale-(--pop-scale) data-starting-style:opacity-0",
						"data-ending-style:opacity-0 data-ending-style:duration-(--dur-popover-exit)",
						"data-instant:duration-0",
						className,
					)}
					{...props}
				/>
			</TooltipPrimitive.Positioner>
		</TooltipPrimitive.Portal>
	)
}

export { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger }
