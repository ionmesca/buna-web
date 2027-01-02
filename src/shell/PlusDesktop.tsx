// The sidebar + and its popover (native PlusMenu, desktop): the room's doors and the Ask field,
// anchored to the +. Its own module so the popover loads after first paint (after-paint.ts);
// PlusSheet.tsx holds the doors and the field, PlusTrigger.tsx the button shown until then.
import { Popover, PopoverContent, PopoverTrigger } from "@ui-sdk/react/popover"
import { useEffect, useRef, useState } from "react"
import { cn } from "@/design-system/cn"
import { PlusPanel } from "@/design-system/components/PlusTile"
import { overPage } from "@/design-system/primitives/over-page"
import { AskField, Heading, PANEL_MOTION, usePlus } from "./PlusSheet"
import { DesktopTrigger } from "./PlusTrigger"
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
		<Popover
			open={mounted && ui.plus}
			onOpenChange={(open, details) => {
				if (!open) return shellUi.close("plus")
				press.click({ detail: (details.event as UIEvent | undefined)?.detail ?? 0 })
			}}
		>
			<PopoverTrigger
				{...press.handlers}
				render={(props) => <DesktopTrigger {...props} live={press.live} label={press.label} />}
			/>
			<PopoverContent
				container={overPage()}
				side="bottom"
				align="start"
				sideOffset={8}
				initialFocus={() => heading.current}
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
			</PopoverContent>
		</Popover>
	)
}
