// The + sheet (native PlusMenu): the room's doors as one row of equal tiles (P0.2's PlusPanel picks
// row or list), then the Ask field. Desktop: a popover anchored to the sidebar +. Phone: the page
// dims (black 22%), the panel rises above the bar, and the bar becomes the Ask field with a ✕ where
// the + was. Tiles come from the registry (actions that declare a `plusTile` for this room); number
// keys 1 to 4 pick them while single-letter shortcuts are on. Opened from the keyboard or the
// palette, it appears at once. The popover (PlusDesktop.tsx) and the phone's sheet (PlusMobile.tsx)
// load after first paint (after-paint.ts); until then the sidebar shows the same + button, and a
// tap on it loads and opens the popover.
import { useLocation } from "@tanstack/react-router"
import { type ComponentProps, type KeyboardEvent, useSyncExternalStore } from "react"
import { type ActionDef, useRunner } from "@/actions"
import { useAssistant } from "@/backend"
import { useScreenContextStore } from "@/context"
import { cn } from "@/design-system/cn"
import { IconButton } from "@/design-system/components/IconButton"
import type { PlusAction } from "@/design-system/components/PlusTile"
import { Icon, type IconName } from "@/design-system/icons/Icon"
import { recipeOnScreen } from "@/domains/recipe"
import { shellPreferences, useShellPreferences } from "./preferences"
import { placeOf, plusDoors } from "./rooms"
import { useShellSlots } from "./slots-context"
import { shellUi } from "./ui-store"
import { HOLDABLE, type PlusPress } from "./usePlusPress"

export function usePlus() {
	const runner = useRunner()
	const screen = useScreenContextStore()
	const place = placeOf(useLocation({ select: (l) => l.pathname }))
	useSyncExternalStore(screen.subscribe, screen.read, screen.read)
	const open = plusDoors(runner.registry, place.plusRoom, screen, {
		reading: recipeOnScreen(screen) !== undefined,
	})
	// Without the assistant the sheet has no Ask field, only the room's doors.
	const assistant = useAssistant()
	const pick = (def: ActionDef) => {
		shellUi.close("plus")
		void runner.run(def.name, {}, { source: "plus" })
	}
	const doors: PlusAction[] = open.map(({ def, tile }) => ({
		id: def.name,
		label: tile.label,
		fullLabel: def.title,
		icon: tile.icon as IconName,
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
		const def = open[index]?.def
		if (!def || event.metaKey || event.ctrlKey || event.altKey) return
		event.preventDefault()
		pick(def)
	}
	return { title: place.title, doors, onKeyDown, assistant }
}

/** `inBar`: the phone's bar is the field's capsule already, so the field draws no capsule of its own. */
export function AskField({ inBar = false }: { inBar?: boolean }) {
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

export function Heading({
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

export const PANEL_MOTION = [
	"transition-[opacity,scale,translate] duration-(--dur-snappy-expand) ease-snappy",
	"data-starting-style:translate-y-(--rise-md) data-starting-style:scale-(--press-scale) data-starting-style:opacity-0",
	"data-ending-style:scale-(--press-scale-chrome) data-ending-style:opacity-0 data-ending-style:duration-(--dur-press) data-ending-style:ease-out",
	"motion-reduce:data-starting-style:translate-y-0 motion-reduce:data-starting-style:scale-100",
	"data-instant:duration-0",
].join(" ")

/** The sidebar +: the chrome's icon button, or Voice's face while a call is live. Open shows as
 *  the chrome's selected wash; the + glyph stays (its Fill art is a square). */
export function DesktopTrigger({
	live,
	label,
	className,
	...props
}: ComponentProps<"button"> & { live: boolean; label: string }) {
	const { VoiceFace } = useShellSlots()
	const { singleKeys } = useShellPreferences()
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
			shortcut={singleKeys ? "c" : undefined}
			className={cn(
				HOLDABLE,
				"data-open:text-label-primary data-open:before:bg-chrome-selected-wash",
				className,
			)}
		/>
	)
}

/** The sidebar + before its popover has loaded: the same button and the same press, so a tap or a
 *  hold works at once (a tap opens the + sheet, which loads the popover). */
export function PlusDesktopPlaceholder({ press }: { press: PlusPress }) {
	return (
		<DesktopTrigger
			{...press.handlers}
			onClick={(event) => press.click(event)}
			aria-haspopup="dialog"
			aria-expanded={false}
			live={press.live}
			label={press.label}
		/>
	)
}
