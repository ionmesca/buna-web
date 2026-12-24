// A sheet, dialog or confirm that its parent mounts only while it is wanted still has to arrive and
// leave. Base UI starts an overlay that is mounted already open in its final state, and one that is
// unmounted cannot play its exit, so such a sheet appeared and vanished in one frame.
//
//   Arriving: every sheet primitive's root goes through `useOverlayOpen`, which mounts it closed and
//   opens it before the first paint. Call sites do nothing.
//   Leaving: `HoldOpen` keeps the sheet and the last value it showed until its exit has played.
//
//     <HoldOpen value={meal}>{(meal) => <MealSheet meal={meal} onClose={close} />}</HoldOpen>
import {
	createContext,
	Fragment,
	type ReactNode,
	useContext,
	useEffect,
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
	const open = value !== null && value !== undefined && value !== false
	const [held, setHeld] = useState<Held<T> | null>(open ? { value, open, turn: 0 } : null)
	const overlays = useRef(0)
	const gone = useRef(false)
	if (open) {
		// Asked for again while leaving: a new sheet, so nothing typed or sent in the last one shows.
		if (!held?.open) setHeld({ value, open, turn: (held?.turn ?? 0) + 1 })
		else if (held.value !== value) setHeld({ ...held, value })
	} else if (held?.open) setHeld({ ...held, open: false })

	const shown = held?.open
	useEffect(() => {
		if (shown) gone.current = false
		// Nothing left to wait for: the sheet closed itself before its value went, or it never opened
		// (its code had not loaded yet).
		else if (gone.current || overlays.current === 0) setHeld(null)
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
				gone.current = true
				setHeld((now) => (now && !now.open ? null : now))
			},
		}),
		[shown],
	)
	if (!held) return null
	return (
		<HoldContext value={hold}>
			<Fragment key={held.turn}>{children(held.value)}</Fragment>
		</HoldContext>
	)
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
