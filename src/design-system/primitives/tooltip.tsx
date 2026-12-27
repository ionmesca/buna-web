// Buna tooltip: UI SDK Tooltip. Ink capsule (tooltip-bg / tooltip-fg), caption type, no arrow.
// The app mounts one (components/NameTips.tsx) and points it at whichever icon-only button the
// pointer or the keyboard rests on, through `anchor`; nothing mounts one per button. It never takes
// the pointer, so it cannot sit between two neighbours.
import { TooltipContent as Content, Tooltip } from "@ui-sdk/react/tooltip"
import type { ComponentProps } from "react"
import { cn, type WithClassName } from "../cn"
import { overPage } from "./over-page"

function TooltipContent({
	className,
	side = "bottom",
	sideOffset = 6,
	align = "center",
	...props
}: WithClassName<ComponentProps<typeof Content>>) {
	return (
		<Content
			container={overPage()}
			align={align}
			side={side}
			sideOffset={sideOffset}
			collisionPadding={8}
			className={cn(
				"pointer-events-none inline-flex w-fit max-w-xs items-center gap-xs rounded-chip border-0 bg-tooltip-bg px-sm py-xs",
				"overflow-visible text-balance text-caption text-tooltip-fg",
				"origin-(--transform-origin) transition-[opacity,scale] duration-(--dur-tooltip) ease-out",
				"data-starting-style:scale-(--pop-scale) data-starting-style:opacity-0",
				"data-ending-style:opacity-0 data-ending-style:duration-(--dur-popover-exit)",
				className,
			)}
			{...props}
		/>
	)
}

export { Tooltip, TooltipContent }
