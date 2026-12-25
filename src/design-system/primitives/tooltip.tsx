// Buna tooltip: Base UI Tooltip. Ink capsule (tooltip-bg / tooltip-fg), caption type, no arrow.
// The app mounts one (components/NameTips.tsx) and points it at whichever icon-only button the
// pointer or the keyboard rests on, through `anchor`; nothing mounts one per button. It never takes
// the pointer, so it cannot sit between two neighbours.
import { Tooltip as TooltipPrimitive } from "@base-ui/react/tooltip"
import { cn, type WithClassName } from "../cn"

function Tooltip(props: TooltipPrimitive.Root.Props) {
	return <TooltipPrimitive.Root data-slot="tooltip" {...props} />
}

type TooltipContentProps = WithClassName<TooltipPrimitive.Popup.Props> &
	Pick<
		TooltipPrimitive.Positioner.Props,
		"align" | "alignOffset" | "anchor" | "side" | "sideOffset"
	>

function TooltipContent({
	className,
	anchor,
	side = "bottom",
	sideOffset = 6,
	align = "center",
	alignOffset = 0,
	...props
}: TooltipContentProps) {
	return (
		<TooltipPrimitive.Portal>
			<TooltipPrimitive.Positioner
				anchor={anchor}
				align={align}
				alignOffset={alignOffset}
				side={side}
				sideOffset={sideOffset}
				collisionPadding={8}
				className="pointer-events-none isolate z-50"
			>
				<TooltipPrimitive.Popup
					data-slot="tooltip-content"
					className={cn(
						"inline-flex w-fit max-w-xs items-center gap-xs rounded-chip bg-tooltip-bg px-sm py-xs",
						"text-balance text-caption text-tooltip-fg",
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

export { Tooltip, TooltipContent }
