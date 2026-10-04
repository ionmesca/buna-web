// The + sheet (native PlusMenu): the room's doors as one row of equal tiles (P0.2's PlusPanel picks
// row or list), then the Ask field. Desktop: a popover anchored to the sidebar +. Phone: the page
// dims (black 22%), the panel rises above the bar, and the bar becomes the Ask field with a ✕ where
// the + was. Tiles come from the registry (actions that declare a `plusTile` for this room); number
// keys 1 to 4 pick them while single-letter shortcuts are on. Opened from the keyboard or the
// palette, it appears at once.
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"
import { Popover as PopoverPrimitive } from "@base-ui/react/popover"
import { useLocation } from "@tanstack/react-router"
import { type ComponentProps, type KeyboardEvent, useRef } from "react"
import { type ActionDef, useRunner } from "@/actions"
import { useScreenContextStore } from "@/context"
import { cn } from "@/design-system/cn"
import { IconButton } from "@/design-system/components/IconButton"
import { type PlusAction, PlusPanel } from "@/design-system/components/PlusTile"
import { Icon, type IconName } from "@/design-system/icons/Icon"
import { shellPreferences } from "./preferences"
import { placeOf, plusTilesFor } from "./rooms"
import { useShellSlots } from "./slots-context"
import { shellUi, useShellUi } from "./ui-store"
import { HOLDABLE, usePlusPress } from "./usePlusPress"

function usePlus() {
	const runner = useRunner()
	const screen = useScreenContextStore()
	const place = placeOf(useLocation({ select: (l) => l.pathname }))
	const defs = plusTilesFor(runner.registry, place.plusRoom, screen)
	const pick = (def: ActionDef) => {
		shellUi.close("plus")
		void runner.run(def.name, {}, { source: "plus" })
	}
	const doors: PlusAction[] = defs.map((def) => ({
		id: def.name,
		label: def.plusTile?.label ?? def.title,
		fullLabel: def.title,
		icon: (def.plusTile?.icon ?? "add") as IconName,
		onSelect: () => pick(def),
	}))
	// 1 to 4 pick a tile, outside text fields, never mid-composition, and only while single-letter
	// shortcuts are on (Settings; WCAG 2.1.4), as src/actions/shortcuts.ts rules for single keys
	// (this is an element listener; that file holds the one window listener).
	const onKeyDown = (event: KeyboardEvent) => {
		if (event.nativeEvent.isComposing || !shellPreferences.get().singleKeys) return
		const target = event.target as HTMLElement
		if (target.closest("input, textarea, [contenteditable='true']")) return
		const index = Number(event.key) - 1
		const def = defs[index]
		if (!def || event.metaKey || event.ctrlKey || event.altKey) return
		event.preventDefault()
		pick(def)
	}
	return { title: place.title, doors, onKeyDown }
}

/** `inBar`: the phone's bar is the field's capsule already, so the field draws no capsule of its own. */
function AskField({ inBar = false }: { inBar?: boolean }) {
	const { PlusAskField } = useShellSlots()
	const runner = useRunner()
	if (PlusAskField) return <PlusAskField inBar={inBar} onSubmitted={() => shellUi.close("plus")} />
	// Until Chat (S8) supplies the shared-draft field, the door opens Ask Buna itself.
	return (
		<button
			type="button"
			onClick={() => void runner.run("open_ask", { open: true }, { source: "plus" })}
			className={cn(
				"flex min-h-(--touch-target) w-full cursor-pointer items-center gap-sm rounded-capsule px-lg text-left text-body text-label-secondary",
				inBar
					? "active:bg-chrome-press-wash"
					: "bg-card shadow-hairline transition-[scale] duration-(--dur-press) ease-out active:scale-(--press-scale-chrome)",
			)}
		>
			<Icon name="chat" />
			<span className="min-w-0 flex-1 truncate">Ask Buna</span>
		</button>
	)
}

function Heading({
	title,
	headingRef,
}: {
	title: string
	headingRef: React.Ref<HTMLHeadingElement>
}) {
	return (
		<h2 ref={headingRef} tabIndex={-1} className="sr-only">
			{title}
		</h2>
	)
}

const PANEL_MOTION = [
	"transition-[opacity,scale,translate] duration-(--dur-snappy-expand) ease-snappy",
	"data-starting-style:translate-y-(--rise-md) data-starting-style:scale-(--press-scale) data-starting-style:opacity-0",
	"data-ending-style:scale-(--press-scale-chrome) data-ending-style:opacity-0 data-ending-style:duration-(--dur-press) data-ending-style:ease-out",
	"motion-reduce:data-starting-style:translate-y-0 motion-reduce:data-starting-style:scale-100",
	"data-instant:duration-0",
].join(" ")

/** The sidebar +: the chrome's icon button, or Voice's face while a call is live. Open shows as
 *  the chrome's selected wash; the + glyph stays (its Fill art is a square). */
function DesktopTrigger({
	live,
	label,
	className,
	...props
}: ComponentProps<"button"> & { live: boolean; label: string }) {
	const { VoiceFace } = useShellSlots()
	if (live && VoiceFace)
		return (
			<button
				type="button"
				{...props}
				aria-label={label}
				className={cn(
					"grid size-(--icon-button) shrink-0 cursor-pointer place-items-center rounded-full",
					HOLDABLE,
					className,
				)}
			>
				<VoiceFace size={30} />
			</button>
		)
	return (
		<IconButton
			{...props}
			icon="add"
			aria-label={label}
			register="chrome"
			size="desktop"
			className={cn(
				HOLDABLE,
				"data-popup-open:text-label-primary data-popup-open:before:bg-chrome-selected-wash",
				className,
			)}
		/>
	)
}

/** Desktop: the sidebar + and its popover. The trigger's press goes through usePlusPress: a tap
 *  opens the popover (Chat while a call is live), a held press talks to Buna and opens nothing. */
export function PlusDesktop() {
	const ui = useShellUi()
	const press = usePlusPress()
	const heading = useRef<HTMLHeadingElement>(null)
	const { title, doors, onKeyDown } = usePlus()
	return (
		<PopoverPrimitive.Root
			open={ui.plus}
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
						<AskField />
					</PopoverPrimitive.Popup>
				</PopoverPrimitive.Positioner>
			</PopoverPrimitive.Portal>
		</PopoverPrimitive.Root>
	)
}

/** Phone: the panel over the dimmed page and the Ask bar where the tabs were. */
export function PlusMobile() {
	const ui = useShellUi()
	const heading = useRef<HTMLHeadingElement>(null)
	const { title, doors, onKeyDown } = usePlus()
	return (
		<DialogPrimitive.Root
			open={ui.plus}
			onOpenChange={(open) => {
				if (!open) shellUi.close("plus")
			}}
		>
			<DialogPrimitive.Portal>
				<DialogPrimitive.Backdrop
					data-instant={ui.instant ? "" : undefined}
					className="fixed inset-0 z-40 bg-overlay-scrim transition-opacity duration-(--dur-press) ease-out data-starting-style:opacity-0 data-ending-style:opacity-0 data-instant:duration-0"
				/>
				<DialogPrimitive.Popup
					initialFocus={heading}
					onKeyDown={onKeyDown}
					aria-label={title}
					data-instant={ui.instant ? "" : undefined}
					data-shell="plus"
					className={cn(
						"fixed inset-x-(--chrome-edge-inset) z-50 flex flex-col gap-(--chrome-stack-gap) outline-none",
						"bottom-[calc(var(--chrome-bottom-inset)+env(safe-area-inset-bottom))] origin-bottom-right",
						PANEL_MOTION,
					)}
				>
					<Heading title={title} headingRef={heading} />
					{doors.length > 0 && <PlusPanel title={title} actions={doors} />}
					<div className="flex items-center gap-(--chrome-gap)">
						<div className="material-chrome flex min-h-(--chrome-height) min-w-0 flex-1 items-center rounded-capsule px-xs [box-shadow:var(--shadow-bar),var(--shadow-hairline),var(--shadow-top-light)]">
							<AskField inBar />
						</div>
						<DialogPrimitive.Close
							aria-label="Close"
							className="material-chrome grid size-(--chrome-orb-diameter) shrink-0 cursor-pointer place-items-center rounded-full text-label-primary [box-shadow:var(--shadow-bar),var(--shadow-hairline),var(--shadow-top-light)] transition-[scale] duration-(--dur-snappy-press) ease-snappy active:scale-(--press-scale-chrome)"
						>
							<Icon name="close" size="lg" />
						</DialogPrimitive.Close>
					</div>
				</DialogPrimitive.Popup>
			</DialogPrimitive.Portal>
		</DialogPrimitive.Root>
	)
}
