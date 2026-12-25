// The phone's floating bar (native FloatingGlassBar): a glass capsule of four icon tabs (Plan,
// Shopping, Library, Ask Buna) and the detached + circle beside it. A wash fills the current tab's
// cell and glides to the next. While a call is live the circle wears Voice's face (S9's slot) and a
// tap opens Chat; holding it starts a call (usePlusPress). Rooms switch instantly; the bar never
// animates a route. In Chat the composer takes the row: the tabs draw back to one button (RoomTabs) and
// the circle steps aside. Settings is a page over the rooms, so the whole bar leaves for it.
import { cn } from "@/design-system/cn"
import { Icon } from "@/design-system/icons/Icon"
import { PlusMobile } from "./after-paint"
import { couldNotOpen } from "./LoadTrouble"
import { GLASS, RECEDE, RECEDED, RoomTabs, useRoomsButton } from "./RoomTabs"
import { useShellSlots } from "./slots-context"
import { shellUi, useShellUi } from "./ui-store"
import { HOLDABLE, usePlusPress } from "./usePlusPress"

const closePlus = couldNotOpen(() => shellUi.close("plus"))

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
	const rooms = useRoomsButton()
	return (
		<>
			{/* Chat draws the same fade under its composer, which grows. */}
			<EdgeDissolve away={away} hidden={rooms.inChat} />
			{/* No view-transition-name or filter on this wrapper: it would become the glass's backdrop
			    root, and the glass would blur only this empty box (F37). Each glass piece carries
			    its own name instead. */}
			<div
				data-shell="tab-bar"
				className="pointer-events-none fixed inset-x-(--chrome-edge-inset) bottom-[calc(var(--chrome-bottom-inset)+env(safe-area-inset-bottom))] z-30 flex items-center gap-(--chrome-gap)"
			>
				<RoomTabs gone={deep || away} covered={covered} instant={ui.instant} rooms={rooms} />
				<PlusCircle covered={covered} gone={away || rooms.shut} />
				<PlusMobile when={ui.plus} onLoadError={closePlus} />
			</div>
		</>
	)
}

/** Rows dissolve into the page before they reach the floating bar (native EdgeScrim): solid up to the
 *  bar's middle, clear 40 px above its top. Under reduced transparency the glass is solid and the
 *  fade closes: page colour up to the bar's top, nothing showing between the pieces. */
function EdgeDissolve({ away, hidden }: { away: boolean; hidden: boolean }) {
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
				hidden && "invisible",
			)}
		/>
	)
}
