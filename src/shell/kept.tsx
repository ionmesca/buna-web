// Screens kept alive once visited (Plan, Library, Shopping), and drawn ahead of the first visit while
// the page is idle (kept-ahead.ts): going back to one shows it as it was
// left, already drawn, instead of drawing it again. The route still decides what is on screen: its
// component hands its search to the host here, and the host draws every kept screen in React's
// <Activity>, visible while its route is matched and hidden (state kept, effects paused) otherwise.
// A kept screen holds its own hooks (navigation, blockers, sheets), so nothing it uses belongs to a
// route component that has gone; it is drawn again only when its search changes.
// The host sits above the frame, so a trip through a cover (Cook) or a change of frame keeps them;
// their page lands where the frame puts `<KeptSlot />`. While hidden, a screen's reads stay live for
// a while (`timedHold`), so a return finds them current. A kept screen belongs to the account that
// drew it: another account never sees it. A kept screen that fails goes to the root's error page,
// as its route would have.
import {
	Activity,
	type ComponentType,
	createContext,
	memo,
	type ReactNode,
	type RefObject,
	Suspense,
	startTransition,
	useCallback,
	useContext,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from "react"
import { createPortal } from "react-dom"
import { type Hold, HoldReads, KEPT_READS_HOLD_MS, useSession } from "@/backend"
import { type KeptComponent, type KeptId, useRoomsAhead } from "./kept-ahead"
import { useScreenHolds } from "./kept-holds"
import { useLastScreen, useStalePictures } from "./last-screen"

export { KEPT_READS_HOLD_MS }

interface KeptEntry {
	Screen: KeptComponent
	search: unknown
	/** The search as text: an equal search keeps the screen as it is. */
	key: string
	/** The signed-in account it was drawn for (null: none). */
	account: string | null
	/** False: dropped, not kept, once its route is left. */
	keep: boolean
}

interface Kept {
	screens: Partial<Record<KeptId, KeptEntry>>
	/** The kept screen whose route is matched now, if any. */
	shown: KeptId | null
}

type Hand = (id: KeptId, entry: Omit<KeptEntry, "account"> | null) => void

const HandContext = createContext<Hand | null>(null)
const PlaceContext = createContext<HTMLElement | null>(null)

function handOver(now: Kept, id: KeptId, entry: KeptEntry | null): Kept {
	if (entry === null) {
		if (now.shown !== id) return now
		if (now.screens[id]?.keep) return { ...now, shown: null }
		const { [id]: _left, ...kept } = now.screens
		return { screens: kept, shown: null }
	}
	const held = now.screens[id]
	const same =
		held?.Screen === entry.Screen &&
		held.key === entry.key &&
		held.account === entry.account &&
		held.keep === entry.keep
	if (same) return now.shown === id ? now : { ...now, shown: id }
	// Screens kept for another account go: nothing of theirs stays in memory.
	const mine = Object.entries(now.screens).filter(([, kept]) => kept?.account === entry.account)
	return { screens: { ...Object.fromEntries(mine), [id]: entry }, shown: id }
}

/** `id` drawn hidden before its first visit, as a visit with nothing in its address would draw it. */
function drawAhead(now: Kept, id: KeptId, Screen: KeptComponent, account: string): Kept {
	if (now.shown === null || now.screens[id]?.account === account) return now
	const entry = { Screen, search: {}, key: "{}", account, keep: true }
	return { ...now, screens: { ...now.screens, [id]: entry } }
}

/** The signed-in account, or the one a restoring session is presumed to be: the answer that it is
 *  changes nothing on screen. Kept through a moment of not knowing (a session read in flight). */
function useAccount(): string | null {
	const session = useSession()
	const [account, setAccount] = useState<string | null>(null)
	const now =
		session.status === "signedIn"
			? session.user.id
			: session.status === "signedOut"
				? null
				: (session.presumed ?? account)
	if (now !== account) setAccount(now)
	return now
}

/** The kept screen itself: drawn again only when its screen or search changes. */
const Drawn = memo(function Drawn({ Screen, search }: { Screen: KeptComponent; search: unknown }) {
	return <Screen search={search} />
})

/** A finite CSS animation (a count's roll, an arrival) plays again when its element comes back from
 *  `display: none`. A room that returns shows as it was left: those finish before the first frame. */
function Settle({
	box,
	hidden,
}: {
	box: RefObject<HTMLElement | null>
	hidden: RefObject<boolean>
}) {
	// Runs when the room is first drawn (twice in development) and each time it is shown again.
	useLayoutEffect(() => {
		if (!hidden.current) return
		for (const animation of box.current?.getAnimations({ subtree: true }) ?? [])
			if (animation.effect?.getComputedTiming().iterations !== Infinity) animation.finish()
	}, [box, hidden])
	return null
}

/** One kept room. Hidden, it is inert: nothing in it takes focus, and page-wide styles that ask
 *  what is on the page (`html:has(…)`) skip it with `:not([inert] *)`. */
function KeptRoom({
	id,
	shown,
	hold,
	Screen,
	search,
}: {
	id: KeptId
	shown: boolean
	hold: Hold
	Screen: KeptComponent
	search: unknown
}) {
	const box = useRef<HTMLDivElement>(null)
	const hidden = useRef(false)
	useLastScreen(id, box, shown)
	useLayoutEffect(() => {
		if (!shown) hidden.current = true
	}, [shown])
	return (
		<div ref={box} className="contents" inert={!shown}>
			<Activity mode={shown ? "visible" : "hidden"}>
				<Suspense fallback={null}>
					<HoldReads hold={hold}>
						<Settle box={box} hidden={hidden} />
						<Drawn Screen={Screen} search={search} />
					</HoldReads>
				</Suspense>
			</Activity>
		</div>
	)
}

/** Keeps the kept screens for everything below it; the frame shows them at `<KeptSlot />`. */
export function KeptScreens({ children }: { children: ReactNode }) {
	const account = useAccount()
	const [kept, setKept] = useState<Kept>({ screens: {}, shown: null })
	const [place] = useState(() => {
		const element = document.createElement("div")
		element.style.display = "contents"
		return element
	})
	const hand = useMemo<Hand>(
		() => (id, entry) => setKept((now) => handOver(now, id, entry && { ...entry, account })),
		[account],
	)
	useRoomsAhead(account, kept.shown !== null, (id, Screen) => {
		if (account !== null)
			startTransition(() => setKept((now) => drawAhead(now, id, Screen, account)))
	})
	const drawn = (Object.keys(kept.screens) as KeptId[]).filter(
		(id) => kept.screens[id]?.account === account || id === kept.shown,
	)
	const holdOf = useScreenHolds(drawn, kept.shown)
	useStalePictures(kept.shown)
	const screens = drawn.map((id) => {
		const { Screen, search, account: owner } = kept.screens[id] as KeptEntry
		return (
			<KeptRoom
				key={`${id}:${owner}`}
				id={id}
				shown={kept.shown === id}
				hold={holdOf(id)}
				Screen={Screen}
				search={search}
			/>
		)
	})
	return (
		<HandContext.Provider value={hand}>
			<PlaceContext.Provider value={place}>
				{children}
				{createPortal(screens, place)}
			</PlaceContext.Provider>
		</HandContext.Provider>
	)
}

/** Where the frame shows the kept screens: beside the router's outlet. */
export function KeptSlot() {
	const place = useContext(PlaceContext)
	const adopt = useCallback(
		(slot: HTMLDivElement | null) => {
			if (!slot || !place) return
			slot.appendChild(place)
			return () => {
				if (place.parentNode === slot) slot.removeChild(place)
			}
		},
		[place],
	)
	return <div className="contents" ref={adopt} />
}

/**
 * In a route's component: `Screen` with the route's search, drawn by the host and kept once the
 * route is left. Outside a host (a story, a test) it draws the screen in place.
 */
export function KeptScreen<S>({
	id,
	Screen,
	search,
	keep = true,
}: {
	id: KeptId
	Screen: ComponentType<{ search: S }>
	search: S
	/** False while the screen should be drawn fresh after it is left (see `keep` on the entry). */
	keep?: boolean
}) {
	const hand = useContext(HandContext)
	useLayoutEffect(() => {
		hand?.(id, { Screen: Screen as KeptComponent, search, key: JSON.stringify(search), keep })
	})
	useLayoutEffect(() => () => hand?.(id, null), [hand, id])
	return hand ? null : <Screen search={search} />
}
