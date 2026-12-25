// The phone's floating bar (native FloatingGlassBar): a glass capsule of four icon tabs (Plan,
// Shopping, Library, Ask Buna) and the detached + circle beside it. A wash fills the current tab's
// cell and glides to the next. While a call is live the circle wears Voice's face (S9's slot) and a
// tap opens Chat; holding it starts a call (usePlusPress). Rooms switch instantly; the bar never
// animates a route. Settings is a page over the rooms, so the whole bar leaves for it.
import { useLocation } from "@tanstack/react-router"
import { useState } from "react"
import { cn } from "@/design-system/cn"
import { Icon, type IconName } from "@/design-system/icons/Icon"
import { PlusMobile } from "./after-paint"
import { couldNotOpen } from "./LoadTrouble"
import { NavLink } from "./NavLink"
import { placeOf, type Room } from "./rooms"
import { useShellSlots } from "./slots-context"
import { shellUi, useShellUi } from "./ui-store"
import { HOLDABLE, usePlusPress } from "./usePlusPress"

const closePlus = couldNotOpen(() => shellUi.close("plus"))

const GLASS =
	"material-chrome [box-shadow:var(--shadow-bar),var(--shadow-hairline),var(--shadow-top-light)]"
const TAB = cn(
	"grid h-full min-w-0 flex-1 cursor-pointer place-items-center rounded-capsule text-label-secondary",
	"transition-[background-color,scale] duration-(--dur-press) ease-out active:scale-(--press-scale-chrome) active:bg-chrome-press-wash",
	"aria-[current=page]:text-label-primary",
)
/** How a piece of the bar leaves (a deep page, Settings) and comes back. */
const RECEDE = "transition-[opacity,translate,scale] duration-(--dur-snappy-selection) ease-snappy"
const RECEDED = "pointer-events-none translate-y-(--rise-md) opacity-0"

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
		label: "Ask Buna",
		path: "/chat",
		action: "open_ask",
		input: { open: true },
	},
]

/** The wash behind the current tab (native ActiveTabTuning), one cell wide. It leaves with the bar
 *  from the tab it was on, and is already on the right one when the bar returns. */
function CurrentWash({ at, gone }: { at: number; gone: boolean }) {
	const [last, setLast] = useState(at)
	if (at >= 0 && at !== last) setLast(at)
	return (
		<span
			key={gone ? "gone" : "here"}
			aria-hidden="true"
			data-slot="current-tab"
			className="pointer-events-none absolute inset-y-xs left-xs -z-10 w-[calc((100%-2*var(--spacing-xs))/4)] rounded-capsule bg-chrome-selected-wash transition-[translate] duration-(--dur-snappy-selection) ease-snappy motion-reduce:transition-none"
			style={{ translate: `${(at >= 0 ? at : last) * 100}%`, opacity: at < 0 && last < 0 ? 0 : 1 }}
		/>
	)
}

/** The four room tabs. */
function RoomTabs({
	gone,
	covered,
	instant,
}: {
	gone: boolean
	covered: boolean
	instant: boolean
}) {
	const current = placeOf(useLocation({ select: (l) => l.pathname })).room
	return (
		<nav
			aria-label="Rooms"
			aria-hidden={gone || undefined}
			inert={gone}
			className={cn(
				GLASS,
				RECEDE,
				"[view-transition-name:chrome-tabs]",
				"pointer-events-auto relative isolate flex h-(--chrome-height) min-w-0 flex-1 items-center rounded-capsule p-xs",
				gone && RECEDED,
				covered && "opacity-0",
				covered && instant && "duration-0",
			)}
		>
			<CurrentWash at={TABS.findIndex((tab) => tab.room === current)} gone={gone} />
			{TABS.map((tab) => (
				<NavLink
					key={tab.room}
					href={tab.path}
					action={tab.action}
					input={tab.input}
					aria-label={tab.label}
					aria-current={tab.room === current ? "page" : undefined}
					className={TAB}
				>
					<Icon name={tab.icon} active={tab.room === current} size="lg" />
				</NavLink>
			))}
		</nav>
	)
}

/** Tap: the + sheet (Chat while a call is live). Hold 450 ms: talk to Buna. */
function PlusCircle({ covered, gone }: { covered: boolean; gone: boolean }) {
	const plus = usePlusPress()
	const { VoiceFace } = useShellSlots()
	return (
		<button
			type="button"
			aria-label={plus.label}
			{...plus.handlers}
			onClick={(event) => plus.click(event)}
			aria-hidden={gone || undefined}
			inert={gone}
			className={cn(
				GLASS,
				RECEDE,
				HOLDABLE,
				"[view-transition-name:chrome-plus]",
				"pointer-events-auto grid size-(--chrome-orb-diameter) shrink-0 cursor-pointer place-items-center rounded-full text-label-primary active:scale-(--press-scale-chrome) active:duration-(--dur-snappy-press)",
				gone && RECEDED,
				covered && "opacity-0",
			)}
		>
			{VoiceFace && plus.live ? <VoiceFace size={56} /> : <Icon name="add" size="lg" />}
		</button>
	)
}

/** On a deep page the tabs recede (native DeepPageNav); the + stays for the page's own doors. On
 *  Settings (`away`) both go, and the fade with them. While the + sheet is up its Ask bar and ✕ stand
 *  where the tabs and the + were, so both step aside (the glass is translucent; anything left under
 *  it would show through). */
export function TabCapsule({ deep = false, away = false }: { deep?: boolean; away?: boolean }) {
	const ui = useShellUi()
	// The sheet loads on its first open (after-paint.ts): the bar steps aside once it can draw.
	const sheetReady = PlusMobile.useReady()
	const covered = ui.plus && sheetReady
	return (
		<>
			<EdgeDissolve away={away} />
			{/* No view-transition-name or filter on this wrapper: it would become the glass's backdrop
			    root, and the glass would blur only this empty box (F37). Each glass piece carries
			    its own name instead. */}
			<div
				data-shell="tab-bar"
				className="pointer-events-none fixed inset-x-(--chrome-edge-inset) bottom-[calc(var(--chrome-bottom-inset)+env(safe-area-inset-bottom))] z-30 flex items-center gap-(--chrome-gap)"
			>
				<RoomTabs gone={deep || away} covered={covered} instant={ui.instant} />
				<PlusCircle covered={covered} gone={away} />
				<PlusMobile when={ui.plus} onLoadError={closePlus} />
			</div>
		</>
	)
}

/** Rows dissolve into the page before they reach the floating bar (native EdgeScrim): solid up to the
 *  bar's middle, clear 40 px above its top. Under reduced transparency the glass is solid and the
 *  fade closes: page colour up to the bar's top, nothing showing between the pieces. */
function EdgeDissolve({ away }: { away: boolean }) {
	return (
		<div
			aria-hidden="true"
			data-shell="edge-dissolve"
			className={cn(
				"edge-fade-bottom fixed inset-x-0 bottom-0 z-20 [view-transition-name:chrome-dissolve]",
				"[--bar-foot:calc(var(--chrome-bottom-inset)+env(safe-area-inset-bottom))]",
				"h-[calc(var(--bar-foot)+var(--chrome-height)+2.5rem)] [--edge-plateau:calc(var(--bar-foot)+var(--chrome-height)/2)]",
				"[@media(prefers-reduced-transparency:reduce)]:[--edge-plateau:calc(var(--bar-foot)+var(--chrome-height))] [@media(prefers-reduced-transparency:reduce)]:[--edge-ramp:0px]",
				"transition-opacity duration-(--dur-snappy-selection) ease-out",
				away && "opacity-0",
			)}
		/>
	)
}
