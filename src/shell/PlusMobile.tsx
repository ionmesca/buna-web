// The + sheet on a phone (native PlusMenu): the page dims (black 22%), the panel rises above the
// bar, and the bar becomes the Ask field with a ✕ where the + was. Its own module so the dialog
// loads after first paint (src/shell/deferred.tsx); the doors and the field live in PlusSheet.tsx.
import { Dialog, DialogBackdrop, DialogClose, DialogContent } from "@ui-sdk/react/dialog"
import { useRef } from "react"
import { cn } from "@/design-system/cn"
import { PlusPanel } from "@/design-system/components/PlusTile"
import { Icon } from "@/design-system/icons/Icon"
import { overPage } from "@/design-system/primitives/over-page"
import { usePageAway } from "@/design-system/primitives/page-away"
import { useKeyboardInPlace } from "@/design-system/primitives/sheet-keyboard"
import { AskField, Heading, PANEL_MOTION, usePlus } from "./PlusSheet"
import { shellUi, useShellUi } from "./ui-store"

/** The Ask bar is the field's capsule: its ends stay round and its buttons at its foot as the words grow.
 *  It wears the field's focus line, drawn for the Tab key alone.
 *  Whole class names: Tailwind reads them from the source as written. */
export const ASK_BAR = cn(
	"material-chrome flex min-h-(--chrome-height) min-w-0 flex-1 items-end rounded-[calc(var(--chrome-height)/2)] px-xs py-[calc((var(--chrome-height)-var(--touch-target)-var(--spacing-xs)*2)/2)]",
	"[box-shadow:var(--shadow-bar),var(--shadow-hairline),var(--shadow-top-light)]",
	"has-[[data-tabbed]]:[box-shadow:var(--shadow-bar),var(--shadow-hairline),var(--shadow-top-light),inset_0_0_0_1.5px_var(--color-label-secondary)]",
)

/** Phone: the panel over the dimmed page and the Ask bar where the tabs were. */
export function PlusMobile() {
	const ui = useShellUi()
	const heading = useRef<HTMLHeadingElement>(null)
	const panel = useRef<HTMLDivElement>(null)
	useKeyboardInPlace(panel)
	usePageAway(ui.plus)
	const { title, doors, onKeyDown, assistant } = usePlus()
	return (
		<Dialog
			container={overPage()}
			modal="trap-focus"
			open={ui.plus}
			onOpenChange={(open) => {
				if (!open) shellUi.close("plus")
			}}
		>
			<DialogBackdrop
				data-instant={ui.instant ? "" : undefined}
				className="fixed inset-0 size-full bg-overlay-scrim transition-opacity duration-(--dur-press) ease-out data-starting-style:opacity-0 data-ending-style:opacity-0 data-instant:duration-0"
			/>
			<DialogContent
				ref={panel}
				initialFocus={() => heading.current}
				onKeyDown={onKeyDown}
				aria-label={title}
				data-instant={ui.instant ? "" : undefined}
				data-shell="plus"
				data-over=""
				className={cn(
					"fixed inset-x-(--chrome-edge-inset) top-auto flex flex-col gap-(--chrome-stack-gap) outline-none",
					// UI SDK says how much of the page the software keyboard covers; the bar stands on it.
					"bottom-[max(calc(var(--chrome-bottom-inset)+env(safe-area-inset-bottom)),calc(var(--keyboard-inset,0px)+var(--spacing-sm)))] origin-bottom-right",
					PANEL_MOTION,
				)}
			>
				<Heading title={title} headingRef={heading} />
				{doors.length > 0 && <PlusPanel title={title} actions={doors} />}
				<div className="flex items-end justify-end gap-(--chrome-gap)">
					{assistant ? (
						<div className={ASK_BAR}>
							<AskField inBar />
						</div>
					) : null}
					<DialogClose
						aria-label="Close"
						className="material-chrome grid size-(--chrome-orb-diameter) shrink-0 cursor-pointer place-items-center rounded-full text-label-primary [box-shadow:var(--shadow-bar),var(--shadow-hairline),var(--shadow-top-light)] transition-[scale] duration-(--dur-snappy-press) ease-snappy active:scale-(--press-scale-chrome)"
					>
						<Icon name="close" size="lg" />
					</DialogClose>
				</div>
			</DialogContent>
		</Dialog>
	)
}
