// A sheet, dialog or confirm that its parent mounts only while it is wanted still has to arrive and
// leave. Base UI starts an overlay that is mounted already open in its final state, and one that is
// unmounted cannot play its exit, so such a sheet appeared and vanished in one frame.
//
//   Arriving: every sheet primitive's root goes through `useOverlayOpen`, which mounts it closed and
//   opens it before the first paint. Call sites do nothing.
//   Leaving: `HoldOpen` keeps the sheet and the last value it showed until its exit has played.
//
//     <HoldOpen value={meal}>{(meal) => <MealSheet meal={meal} onClose={close} />}</HoldOpen>
//
//   Answered after it left: a sheet that closes itself once its write lands closes through
//   `useOwnClose`, so a late answer never closes the sheet opened after it.
//
//   Leaving after its row: a menu or a question that a list's row draws, and whose answer removes
//   that row, goes in `Outlive`. It then lives beside the rows (in ListMotion's `OverlayHome`) and
//   finishes closing after its row has gone.
import {
	createContext,
	Fragment,
	type ReactNode,
	useCallback,
	useContext,
	useEffect,
	useId,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from "react"

interface Hold {
	open: boolean
	/** An overlay root is inside; returns its goodbye. */
	enter(): () => void
	/** Its exit has played. */
	left(): void
}

/** The hold of the nearest `HoldOpen`; an overlay clears it for whatever opens inside itself. */
export const HoldContext = createContext<Hold | null>(null)

export interface HoldOpenProps<T> {
	/** What the sheet shows; null, undefined or false closes it. */
	value: T | null | undefined | false
	/** The sheet, drawn as open: it closes when `value` goes. */
	children(value: T): ReactNode
}

interface Held<T> {
	value: T
	open: boolean
	turn: number
}

export function HoldOpen<T>({ value, children }: HoldOpenProps<T>) {
	const outer = useContext(HoldContext)
	// A hidden screen's sheet goes with it, unseen. Back on screen, it opens only if still asked for.
	const away = useAway()
	const wanted = !away && value !== null && value !== undefined && value !== false
	const open = wanted && outer?.open !== false
	const [held, setHeld] = useState<Held<T> | null>(open ? { value, open, turn: 0 } : null)
	const overlays = useRef(0)
	if (open) {
		// Asked for again while leaving: a new sheet, so nothing typed or sent in the last one shows.
		if (!held?.open) setHeld({ value, open, turn: (held?.turn ?? 0) + 1 })
		else if (held.value !== value) setHeld({ ...held, value })
	} else if (away && held) setHeld(null)
	else if (held?.open) setHeld({ ...held, open: false })

	const shown = held?.open
	useEffect(() => {
		// Nothing inside can play an exit (its code had not loaded yet).
		if (shown === false && overlays.current === 0) setHeld(null)
	}, [shown])
	const hold = useMemo<Hold>(
		() => ({
			open: Boolean(shown),
			enter: () => {
				overlays.current += 1
				return () => {
					overlays.current -= 1
				}
			},
			left: () => {
				setHeld((now) => (now && !now.open ? null : now))
				outer?.left()
			},
		}),
		[shown, outer],
	)
	if (!held) return null
	return (
		<HoldContext value={hold}>
			<Fragment key={held.turn}>{children(held.value)}</Fragment>
		</HoldContext>
	)
}

/** `close`, for as long as this sheet (inside a `HoldOpen`) is the one that is open. An answer that
 *  comes after the person closed the sheet must not close the next one, or act on another page. */
export function useOwnClose<A extends unknown[]>(close: (...args: A) => void) {
	const open = useContext(HoldContext)?.open !== false
	const own = useRef<((...args: A) => void) | null>(null)
	useLayoutEffect(() => {
		own.current = open ? close : null
		return () => {
			own.current = null
		}
	})
	return useCallback((...args: A) => own.current?.(...args), [])
}

interface OverlayRoot {
	open?: boolean | undefined
	onOpenChangeComplete?: ((open: boolean) => void) | undefined
}

/** For the sheet primitives' roots: the `open` and `onOpenChangeComplete` to hand to Base UI. A root
 *  that opens from its own trigger (no `open`) passes through. */
export function useOverlayOpen({ open, onOpenChangeComplete }: OverlayRoot): OverlayRoot {
	const hold = useContext(HoldContext)
	const [arrived, setArrived] = useState(!open)
	useLayoutEffect(() => setArrived(true), [])
	const enter = hold?.enter
	useLayoutEffect(() => enter?.(), [enter])
	if (open === undefined) return onOpenChangeComplete ? { onOpenChangeComplete } : {}
	const now = open && arrived && hold?.open !== false
	return {
		open: now,
		onOpenChangeComplete: (settled) => {
			// The closed frame a sheet is mounted with is not a close.
			if (!settled && open && hold?.open !== false) return
			onOpenChangeComplete?.(settled)
			if (!settled) hold?.left()
		},
	}
}

/**
 * A screen kept between visits (shell/kept.tsx) is hidden with whatever is open on it. For a menu,
 * sheet or confirm whose owner holds its open state: it closes as the screen goes, so a return finds
 * it closed, as on a screen drawn anew. `setOpen` must be a state setter (stable); `null` closes one
 * whose state is what it shows.
 */
export function useClosedWhenHidden(setOpen: (closed: false) => void): void
export function useClosedWhenHidden(setOpen: (closed: null) => void, closed: null): void
export function useClosedWhenHidden(
	setOpen: ((closed: false) => void) | ((closed: null) => void),
	closed: false | null = false,
): void {
	useLayoutEffect(
		() => () => (setOpen as (closed: false | null) => void)(closed),
		[setOpen, closed],
	)
}

/** A key for an overlay's root: a new one when its screen is hidden with it open. Drawn anew, it
 *  comes back closed, where one that was closed unseen would be seen leaving. */
export function useFreshWhenHidden(open: boolean | undefined): number {
	const [turn, setTurn] = useState(0)
	const now = useRef(open)
	useLayoutEffect(() => {
		now.current = open
	})
	useLayoutEffect(
		() => () => {
			if (now.current) setTurn((n) => n + 1)
		},
		[],
	)
	return turn
}

/** True while the screen around this is hidden (kept.tsx), and until it is back. */
function useAway(): boolean {
	const [away, setAway] = useState(false)
	useLayoutEffect(() => {
		setAway(false)
		return () => setAway(true)
	}, [])
	return away
}

interface OwnRoot<Details extends { isCanceled: boolean }> {
	open?: boolean | undefined
	defaultOpen?: boolean | undefined
	onOpenChange?: ((open: boolean, details: Details) => void) | undefined
}

/** For a primitive's root that opens from its own trigger: the open state its caller left to it, so
 *  that it closes with a screen that is hidden. A root its caller controls passes through. */
export function useOwnOpen<Details extends { isCanceled: boolean }>({
	open,
	defaultOpen = false,
	onOpenChange,
}: OwnRoot<Details>): Pick<OwnRoot<Details>, "open" | "onOpenChange"> {
	const [own, setOwn] = useState(defaultOpen)
	useClosedWhenHidden(setOwn)
	if (open !== undefined) return { open, onOpenChange }
	return {
		open: own,
		onOpenChange: (next, details) => {
			onOpenChange?.(next, details)
			if (!details.isCanceled) setOwn(next)
		},
	}
}

interface Home {
	put(id: string, overlay: ReactNode, open: boolean): void
	leave(id: string): void
}
const HomeContext = createContext<Home | null>(null)

interface Guest {
	overlay: ReactNode
	/** Open, or still closing. */
	showing: boolean
	/** Its row has gone. */
	alone: boolean
}

/** Beside a list's rows: where their overlays live, so that none is cut off when its row leaves. */
export function OverlayHome({ children }: { children: ReactNode }) {
	const [guests, setGuests] = useState<ReadonlyMap<string, Guest>>(new Map())
	const home = useMemo(() => {
		const edit = (id: string, next: (guest: Guest | undefined) => Guest | undefined) =>
			setGuests((now) => {
				const guest = next(now.get(id))
				if (guest === now.get(id)) return now
				const all = new Map(now)
				if (guest) all.set(id, guest)
				else all.delete(id)
				return all
			})
		return {
			put: (id: string, overlay: ReactNode, open: boolean) =>
				edit(id, (guest) => ({ overlay, showing: open || guest?.showing === true, alone: false })),
			leave: (id: string) =>
				edit(id, (guest) => (guest?.showing ? { ...guest, alone: true } : undefined)),
			closed: (id: string) =>
				edit(id, (guest) => (guest?.alone ? undefined : guest && { ...guest, showing: false })),
		}
	}, [])
	return (
		<HomeContext value={home}>
			{children}
			{[...guests].map(([id, { overlay, alone }]) => (
				<Lodging key={id} open={!alone} onClosed={() => home.closed(id)}>
					{overlay}
				</Lodging>
			))}
		</HomeContext>
	)
}

function Lodging(props: { open: boolean; onClosed(): void; children: ReactNode }) {
	const { open, onClosed, children } = props
	const closed = useRef(onClosed)
	closed.current = onClosed
	const hold = useMemo<Hold>(
		() => ({ open, enter: () => () => {}, left: () => closed.current() }),
		[open],
	)
	return <HoldContext value={hold}>{children}</HoldContext>
}

/** An overlay drawn by a row, which finishes closing even when the row has gone. */
export function Outlive({ open, children }: { open: boolean; children: ReactNode }) {
	const home = useContext(HomeContext)
	const id = useId()
	useLayoutEffect(() => home?.put(id, children, open))
	useLayoutEffect(() => () => home?.leave(id), [home, id])
	return home ? null : children
}
