// The sidebar + and its popover (native PlusMenu, desktop): the room's doors and the Ask field,
// anchored to the +. Its own module so Base UI's popover loads after first paint (after-paint.ts);
// PlusSheet.tsx holds the doors, the field and the placeholder button shown until then.
import { Popover as PopoverPrimitive } from "@base-ui/react/popover"
import { useEffect, useRef, useState } from "react"
import { cn } from "@/design-system/cn"
import { PlusPanel } from "@/design-system/components/PlusTile"
import { AskField, DesktopTrigger, Heading, PANEL_MOTION, usePlus } from "./PlusSheet"
import { shellUi, useShellUi } from "./ui-store"
import type { PlusPress } from "./usePlusPress"

/** Desktop: the sidebar + and its popover. The trigger's press goes through usePlusPress: a tap
 *  opens the popover (Chat while a call is live), a held press talks to Buna and opens nothing.
 *  The press comes from the sidebar, so a hold that began on the placeholder survives the swap.
 *  It replaces the placeholder on the first open, so it mounts closed and opens a frame later: a
 *  popover mounted open would skip its enter motion. */
export function PlusDesktop({ press }: { press: PlusPress }) {
	const ui = useShellUi()
	const heading = useRef<HTMLHeadingElement>(null)
	const { title, doors, onKeyDown, assistant } = usePlus()
	const [mounted, setMounted] = useState(false)
	useEffect(() => {
		const frame = requestAnimationFrame(() => setMounted(true))
		return () => cancelAnimationFrame(frame)
	}, [])
	return (
		<PopoverPrimitive.Root
			open={mounted && ui.plus}
			onOpenChange={(open, details) => {
				if (!open) return shellUi.close("plus")
				press.click({ detail: (details.event as UIEvent).detail ?? 0 })
			}}
		>
			<PopoverPrimitive.Trigger
				{...press.handlers}
				render={(props) => <DesktopTrigger {...props} live={press.live} label={press.label} />}
			/>
			<PopoverPrimitive.Portal>
				<PopoverPrimitive.Positioner side="bottom" align="start" sideOffset={8} className="z-50">
					<PopoverPrimitive.Popup
						initialFocus={heading}
						onKeyDown={onKeyDown}
						aria-label={title}
						data-instant={ui.instant ? "" : undefined}
						data-shell="plus"
						className={cn(
							"flex w-[22.5rem] flex-col gap-sm rounded-panel bg-background p-sm outline-none",
							"shadow-[var(--shadow-hairline),var(--shadow-pop)] origin-(--transform-origin)",
							PANEL_MOTION,
						)}
					>
						<Heading title={title} headingRef={heading} />
						{doors.length > 0 && <PlusPanel title={title} actions={doors} />}
						{assistant ? <AskField /> : null}
					</PopoverPrimitive.Popup>
				</PopoverPrimitive.Positioner>
			</PopoverPrimitive.Portal>
		</PopoverPrimitive.Root>
	)
}
