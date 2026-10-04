// The phone's floating bar (native FloatingGlassBar): a glass capsule of four icon tabs (Plan,
// Shopping, Library, Ask Buna) and the detached + circle beside it. While a call is live the circle
// wears Voice's face (S9's slot) and a tap opens Chat; holding it starts a call (usePlusPress).
// Rooms switch instantly; the bar never animates a route.
import { useLocation } from "@tanstack/react-router"
import { useRunAction } from "@/actions"
import { cn } from "@/design-system/cn"
import { Icon, type IconName } from "@/design-system/icons/Icon"
import { PlusMobile } from "./after-paint"
import { useAskOpen } from "./ask-state"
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
	"aria-[current=page]:text-label-primary aria-pressed:text-label-primary",
)

function Tab({
	room,
	icon,
	label,
	path,
	action,
	current,
}: {
	room: Room
	icon: IconName
	label: string
	path: string
	action: string
	current: Room | null
}) {
	const here = current === room
	return (
		<NavLink
			href={path}
			action={action}
			aria-label={label}
			aria-current={here ? "page" : undefined}
			className={TAB}
		>
			<Icon name={icon} active={here} size="lg" />
		</NavLink>
	)
}

/** The four room tabs. Chat is current on its own page and pressed while Ask is open over
 *  another (F36). */
function RoomTabs({
	deep,
	covered,
	instant,
}: {
	deep: boolean
	covered: boolean
	instant: boolean
}) {
	const current = placeOf(useLocation({ select: (l) => l.pathname })).room
	const askOpen = useAskOpen()
	const ask = useRunAction("open_ask")
	const chatHere = current === "chat"
	return (
		<nav
			aria-label="Rooms"
			aria-hidden={deep || undefined}
			inert={deep}
			className={cn(
				GLASS,
				"[view-transition-name:chrome-tabs]",
				"pointer-events-auto flex h-(--chrome-height) min-w-0 flex-1 items-center rounded-capsule p-xs",
				"transition-[opacity,translate] duration-(--dur-snappy-selection) ease-snappy",
				deep && "pointer-events-none translate-y-(--rise-md) opacity-0",
				covered && "opacity-0",
				covered && instant && "duration-0",
			)}
		>
			<Tab room="plan" icon="plan" label="Plan" path="/plan" action="go_plan" current={current} />
			<Tab
				room="shopping"
				icon="shopping"
				label="Shopping"
				path="/shopping"
				action="go_shopping"
				current={current}
			/>
			<Tab
				room="library"
				icon="library"
				label="Library"
				path="/library"
				action="go_library"
				current={current}
			/>
			<button
				type="button"
				aria-label="Ask Buna"
				aria-current={chatHere ? "page" : undefined}
				aria-pressed={chatHere ? undefined : askOpen}
				className={TAB}
				onClick={() => void ask.run({})}
			>
				<Icon name="chat" active={chatHere || askOpen} size="lg" />
			</button>
		</nav>
	)
}

/** Tap: the + sheet (Chat while a call is live). Hold 450 ms: talk to Buna. */
function PlusCircle({ covered }: { covered: boolean }) {
	const plus = usePlusPress()
	const { VoiceFace } = useShellSlots()
	return (
		<button
			type="button"
			aria-label={plus.label}
			{...plus.handlers}
			onClick={(event) => plus.click(event)}
			className={cn(
				GLASS,
				HOLDABLE,
				"[view-transition-name:chrome-plus]",
				"pointer-events-auto grid size-(--chrome-orb-diameter) shrink-0 cursor-pointer place-items-center rounded-full text-label-primary transition-[scale] duration-(--dur-snappy-press) ease-snappy active:scale-(--press-scale-chrome)",
				covered && "opacity-0",
			)}
		>
			{VoiceFace && plus.live ? <VoiceFace size={56} /> : <Icon name="add" size="lg" />}
		</button>
	)
}

/** On a deep page the tabs recede (native DeepPageNav); the + stays for the page's own doors. While
 *  the + sheet is up its Ask bar and ✕ stand where the tabs and the + were, so both step aside (the
 *  glass is translucent; anything left under it would show through). */
export function TabCapsule({ deep = false }: { deep?: boolean }) {
	const ui = useShellUi()
	// The sheet loads on its first open (after-paint.ts): the bar steps aside once it can draw.
	const sheetReady = PlusMobile.useReady()
	const covered = ui.plus && sheetReady
	return (
		<>
			<EdgeDissolve />
			{/* No view-transition-name or filter on this wrapper: it would become the glass's backdrop
			    root, and the glass would blur only this empty box (F37). Each glass piece carries
			    its own name instead. */}
			<div
				data-shell="tab-bar"
				className="pointer-events-none fixed inset-x-(--chrome-edge-inset) bottom-[calc(var(--chrome-bottom-inset)+env(safe-area-inset-bottom))] z-30 flex items-center gap-(--chrome-gap)"
			>
				<RoomTabs deep={deep} covered={covered} instant={ui.instant} />
				<PlusCircle covered={covered} />
				<PlusMobile when={ui.plus} onLoadError={closePlus} />
			</div>
		</>
	)
}

/** Content fades into the page colour before it reaches the floating bar (native EdgeScrim): solid
 *  up to the bar's lower edge, clear 56 px above its top. Under reduced transparency the glass is
 *  solid and the fade closes: page colour up to the bar's top, nothing showing between the pieces. */
function EdgeDissolve() {
	return (
		<div
			aria-hidden="true"
			data-shell="edge-dissolve"
			className={cn(
				"pointer-events-none fixed inset-x-0 bottom-0 z-20 [view-transition-name:chrome-dissolve]",
				"h-[calc(var(--chrome-bottom-inset)+env(safe-area-inset-bottom)+var(--chrome-height)+3.5rem)]",
				"bg-[linear-gradient(to_top,var(--color-background)_calc(var(--chrome-bottom-inset)+env(safe-area-inset-bottom)),transparent)]",
				// Reduced transparency: no fade at all. Solid up to the bar's top, gaps included.
				"[@media(prefers-reduced-transparency:reduce)]:bg-[linear-gradient(to_top,var(--color-background)_calc(var(--chrome-bottom-inset)+env(safe-area-inset-bottom)+var(--chrome-height)),transparent_0)]",
			)}
		/>
	)
}
