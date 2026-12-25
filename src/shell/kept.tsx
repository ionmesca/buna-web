// Screens kept alive once visited (Plan, Library, Shopping): going back to one shows it as it was
// left, already drawn, instead of drawing it again. The route still decides what is on screen: its
// component hands its search to the host here, and the host draws every kept screen in React's
// <Activity>, visible while its route is matched and hidden (state kept, effects paused) otherwise.
// A kept screen holds its own hooks (navigation, blockers, sheets), so nothing it uses belongs to a
// route component that has gone; it is drawn again only when its search changes. Its reads stay
// live for a while once hidden (HoldReads), so a return finds them current. A kept screen belongs
// to the account that drew it: another account never sees it, and gets fresh screens of its own.
import type { ErrorComponentProps } from "@tanstack/react-router"
import {
	Activity,
	Component,
	type ComponentType,
	createContext,
	type ReactNode,
	Suspense,
	useContext,
	useLayoutEffect,
	useMemo,
	useState,
} from "react"
import { HoldReads, useSession } from "@/backend"
import { RouteError } from "./RouteError"

export type KeptId = "plan" | "library" | "shopping"

/** How long a hidden kept screen's reads stay live: a return within it finds them current. */
export const KEPT_READS_HOLD_MS = 10 * 60_000

// biome-ignore lint/suspicious/noExplicitAny: each kept screen has its own search shape
type KeptComponent = ComponentType<{ search: any }>

interface KeptEntry {
	Screen: KeptComponent
	search: unknown
	/** The search as text: an equal search keeps the screen as it is. */
	key: string
	/** The signed-in account it was drawn for (null: none). */
	account: string | null
}

interface Kept {
	screens: Partial<Record<KeptId, KeptEntry>>
	/** The kept screen whose route is matched now, if any. */
	shown: KeptId | null
}

type Hand = (id: KeptId, entry: Omit<KeptEntry, "account"> | null) => void

const HandContext = createContext<Hand | null>(null)

function handOver(now: Kept, id: KeptId, entry: KeptEntry | null): Kept {
	if (entry === null) return now.shown === id ? { ...now, shown: null } : now
	const held = now.screens[id]
	const same =
		held?.Screen === entry.Screen && held.key === entry.key && held.account === entry.account
	if (same) return now.shown === id ? now : { ...now, shown: id }
	// Screens kept for another account go: nothing of theirs stays in memory.
	const mine = Object.entries(now.screens).filter(([, kept]) => kept?.account === entry.account)
	return { screens: { ...Object.fromEntries(mine), [id]: entry }, shown: id }
}

/** The signed-in account, kept through a moment of not knowing (a session read in flight). */
function useAccount(): string | null {
	const session = useSession()
	const [account, setAccount] = useState<string | null>(null)
	const now =
		session.status === "signedIn"
			? session.user.id
			: session.status === "signedOut"
				? null
				: account
	if (now !== account) setAccount(now)
	return now
}

/** Draws the kept screens beside `children` (the router's outlet). */
export function KeptScreens({ children }: { children: ReactNode }) {
	const account = useAccount()
	const [kept, setKept] = useState<Kept>({ screens: {}, shown: null })
	const hand = useMemo<Hand>(
		() => (id, entry) => setKept((now) => handOver(now, id, entry && { ...entry, account })),
		[account],
	)
	const drawn = (Object.keys(kept.screens) as KeptId[]).flatMap((id) => {
		const entry = kept.screens[id] as KeptEntry
		return entry.account === account || id === kept.shown ? [{ id, entry }] : []
	})
	return (
		<HandContext.Provider value={hand}>
			{children}
			{drawn.map(({ id, entry: { Screen, search, account: owner } }) => (
				<Activity key={`${id}:${owner}`} mode={kept.shown === id ? "visible" : "hidden"}>
					<ScreenBoundary>
						<Suspense fallback={null}>
							<HoldReads ms={KEPT_READS_HOLD_MS}>
								<Screen search={search} />
							</HoldReads>
						</Suspense>
					</ScreenBoundary>
				</Activity>
			))}
		</HandContext.Provider>
	)
}

/**
 * In a route's component: `Screen` with the route's search, drawn by the host and kept once the
 * route is left. Outside a host (a story, a test) it draws the screen in place.
 */
export function KeptScreen<S>({
	id,
	Screen,
	search,
}: {
	id: KeptId
	Screen: ComponentType<{ search: S }>
	search: S
}) {
	const hand = useContext(HandContext)
	useLayoutEffect(() => {
		hand?.(id, { Screen: Screen as KeptComponent, search, key: JSON.stringify(search) })
	})
	useLayoutEffect(() => () => hand?.(id, null), [hand, id])
	return hand ? null : <Screen search={search} />
}

/** A kept screen that fails shows the route error page in its place, as its route would have. */
class ScreenBoundary extends Component<{ children: ReactNode }, { error: unknown }> {
	state: { error: unknown } = { error: null }
	static getDerivedStateFromError(error: unknown) {
		return { error }
	}
	render() {
		if (this.state.error === null) return this.props.children
		const props = {
			error: this.state.error,
			reset: () => this.setState({ error: null }),
		} as ErrorComponentProps
		return <RouteError {...props} />
	}
}
