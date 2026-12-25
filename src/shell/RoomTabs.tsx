// The room tabs of the phone's bar (no Chat on an install without the assistant), and what they
// become in Chat (native's rooms button). There the composer stands in the bar's row, so the capsule
// draws back to one cell: the room you are in and a chevron. A tap opens the tabs again over the
// row, and the room, the thread or Esc puts them back.
import { useLocation } from "@tanstack/react-router"
import { type KeyboardEvent, useEffect, useRef, useState, useSyncExternalStore } from "react"
import { useAssistant } from "@/backend"
import { useScreenContextStore } from "@/context"
import { cn } from "@/design-system/cn"
import { Icon, type IconName } from "@/design-system/icons/Icon"
import { NavLink } from "./NavLink"
import { placeOf, type Room } from "./rooms"

export const GLASS =
	"material-chrome [box-shadow:var(--shadow-bar),var(--shadow-hairline),var(--shadow-top-light)]"
/** How a piece of the bar leaves (a deep page, Settings) and comes back. */
export const RECEDE =
	"transition-[opacity,translate,scale,flex-grow,flex-basis] duration-(--dur-snappy-selection) ease-snappy motion-reduce:transition-opacity"
export const RECEDED = "pointer-events-none translate-y-(--rise-md) opacity-0"
const TAB = cn(
	"grid h-full min-w-0 flex-1 cursor-pointer place-items-center rounded-capsule text-label-secondary",
	"transition-[background-color,scale] duration-(--dur-press) ease-out active:scale-(--press-scale-chrome) active:bg-chrome-press-wash",
	"aria-[current=page]:text-label-primary",
)

interface TabDef {
	room: Room
	icon: IconName
	label: string
	path: string
	action: string
	input?: Record<string, unknown>
}

const TABS: readonly TabDef[] = [
	{ room: "plan", icon: "plan", label: "Plan", path: "/plan", action: "go_plan" },
	{
		room: "shopping",
		icon: "shopping",
		label: "Shopping",
		path: "/shopping",
		action: "go_shopping",
	},
	{ room: "library", icon: "library", label: "Library", path: "/library", action: "go_library" },
	{
		room: "chat",
		icon: "chat",
		label: "Chat",
		path: "/chat",
		action: "open_ask",
		input: { open: true },
	},
]

/** Whether Chat's composer is up in its room (Chat publishes it): it takes the bar's row. */
function useComposerInRow(): boolean {
	const screen = useScreenContextStore()
	return useSyncExternalStore(screen.subscribe, () => {
		const chat = screen.read().data.chat as { frame?: string; gate?: string } | undefined
		return chat?.frame === "room" && chat.gate === "open"
	})
}

export interface RoomsButton {
	/** Chat's composer has the row. */
	inChat: boolean
	/** The tabs are drawn back to the one button. */
	shut: boolean
	setOpen(open: boolean): void
}

/** The tabs' two sizes in Chat. A press anywhere but on the bar puts them back. */
export function useRoomsButton(): RoomsButton {
	const inChat = useComposerInRow()
	const [open, setOpen] = useState(false)
	useEffect(() => {
		if (!inChat) setOpen(false)
	}, [inChat])
	useEffect(() => {
		if (!open) return
		const away = (event: PointerEvent) => {
			if (!(event.target as Element).closest('[data-shell="tab-bar"]')) setOpen(false)
		}
		document.addEventListener("pointerdown", away)
		return () => document.removeEventListener("pointerdown", away)
	}, [open])
	return { inChat, shut: inChat && !open, setOpen }
}

/** The wash behind the current tab (native ActiveTabTuning), one cell of `cells` wide. It leaves
 *  with the bar from the tab it was on, and is already on the right one when the bar returns. */
type WashProps = { at: number; cells: number; gone: boolean; shut: boolean }
function CurrentWash({ at, cells, gone, shut }: WashProps) {
	const [last, setLast] = useState(at)
	if (at >= 0 && at !== last) setLast(at)
	return (
		<span
			key={gone ? "gone" : "here"}
			aria-hidden="true"
			data-slot="current-tab"
			className="pointer-events-none absolute inset-y-xs left-xs -z-10 rounded-capsule bg-chrome-selected-wash transition-[translate,opacity] duration-(--dur-snappy-selection) ease-snappy motion-reduce:transition-none"
			style={{
				width: `calc((100% - 2 * var(--spacing-xs)) / ${cells})`,
				translate: `${(at >= 0 ? at : last) * 100}%`,
				opacity: shut || (at < 0 && last < 0) ? 0 : 1,
			}}
		/>
	)
}

/** Focus goes with the control that was pressed: into the tabs as they open, back to the button on
 *  Esc or the room's own tab. */
function useFollowingFocus(shut: boolean) {
	const nav = useRef<HTMLElement>(null)
	const pressed = useRef(false)
	// biome-ignore lint/correctness/useExhaustiveDependencies: runs once the tabs have changed size
	useEffect(() => {
		if (!pressed.current) return
		pressed.current = false
		nav.current
			?.querySelector<HTMLElement>("button, [aria-current=page]:not([inert])")
			?.focus({ preventScroll: true })
	}, [shut])
	return { nav, pressed }
}

/** One tab. Drawn back, the room you are in is the one that stays; opened again, its tab puts the
 *  others away instead of going where you are. */
function RoomTab({
	tab,
	here,
	shut,
	onPutBack,
}: {
	tab: TabDef
	here: boolean
	shut: boolean
	onPutBack?: () => void
}) {
	return (
		<span
			onClickCapture={(event) => {
				if (!onPutBack) return
				event.preventDefault()
				event.stopPropagation()
				onPutBack()
			}}
			className={cn(
				"flex h-full min-w-0 flex-1 overflow-clip rounded-capsule transition-[flex-grow,opacity,padding] duration-(--dur-snappy-selection) ease-snappy motion-reduce:transition-opacity",
				shut && (here ? "pe-lg" : "grow-0 opacity-0"),
			)}
		>
			<NavLink
				href={tab.path}
				action={tab.action}
				input={tab.input}
				inert={shut}
				aria-label={tab.label}
				aria-current={here ? "page" : undefined}
				className={TAB}
			>
				<Icon name={tab.icon} active={here} size="lg" />
			</NavLink>
		</span>
	)
}

export function RoomTabs({
	gone,
	covered,
	instant,
	rooms,
}: {
	gone: boolean
	covered: boolean
	instant: boolean
	rooms: RoomsButton
}) {
	const current = placeOf(useLocation({ select: (l) => l.pathname })).room
	// An install without the assistant has no Chat room: its tab leaves the bar, not just the view.
	const assistant = useAssistant()
	const tabs = assistant ? TABS : TABS.filter((tab) => tab.room !== "chat")
	const { inChat, shut } = rooms
	const { nav, pressed } = useFollowingFocus(shut)
	const turn = (open: boolean) => {
		pressed.current = true
		rooms.setOpen(open)
	}
	const onKeyDown = (event: KeyboardEvent) => {
		if (event.key === "Escape" && inChat && !shut) turn(false)
	}
	return (
		<nav
			ref={nav}
			aria-label="Rooms"
			aria-hidden={gone || undefined}
			inert={gone}
			data-rooms={inChat ? (shut ? "button" : "open") : undefined}
			onKeyDown={onKeyDown}
			className={cn(
				GLASS,
				RECEDE,
				"[view-transition-name:chrome-tabs]",
				"pointer-events-auto relative isolate flex h-(--chrome-height) min-w-0 flex-1 items-center rounded-capsule p-xs",
				shut && "grow-0 basis-(--rooms-button)",
				gone && RECEDED,
				covered && "opacity-0",
				covered && instant && "duration-0",
			)}
		>
			<CurrentWash
				at={tabs.findIndex((tab) => tab.room === current)}
				cells={tabs.length}
				gone={gone}
				shut={shut}
			/>
			{tabs.map((tab) => (
				<RoomTab
					key={tab.room}
					tab={tab}
					here={tab.room === current}
					shut={shut}
					{...(inChat && tab.room === current ? { onPutBack: () => turn(false) } : {})}
				/>
			))}
			{shut ? (
				<button
					type="button"
					aria-label="Rooms"
					aria-expanded="false"
					onClick={() => turn(true)}
					className="absolute inset-0 grid cursor-pointer place-items-center justify-items-end rounded-capsule pe-2.5 text-label-primary transition-[background-color,opacity] duration-(--dur-color) ease-out active:bg-chrome-press-wash starting:opacity-0"
				>
					<Icon name="chevronUp" className="size-3! opacity-50" />
				</button>
			) : null}
		</nav>
	)
}
