// Shell parts nobody sees at first paint (the palette, sheets, the confirm dialog, the toast host)
// stay out of the first load (docs/decisions/2026-10-04-int-bundle.md). Each loads the first time
// it is wanted, or once the page is idle after the first paint, whichever comes first, and then
// stays mounted, so its own open and close motion run exactly as before. Until it has loaded it
// renders nothing (these parts are closed at first paint), or its placeholder: the same trigger
// with the same press for a part with a visible one. A placeholder that draws a trigger stays until
// the part is first wanted (`holdUntilWanted`), so an idle load never swaps a button out from under
// a pointer or the keyboard focus.
import {
	type ComponentType,
	useEffect,
	useEffectEvent,
	useState,
	useSyncExternalStore,
} from "react"

interface WhenProps {
	/** Asks for the part now (an open sheet, a pending question). */
	when?: boolean
	/** Told each time a load it asked for fails (a question that cannot be shown is a no). */
	onLoadError?: () => void
}

export interface Deferred<P extends object> {
	/** Renders the part once loaded. */
	(props: P & WhenProps): React.JSX.Element | null
	/** Starts loading (idempotent); resolves once the part can render. */
	preload(): Promise<void>
	/** Whether the part has loaded (what it covers can hide only once it can draw). */
	useReady(): boolean
}

/** A failed load asked for again while still wanted: 1 s, 2 s, 4 s, then every 8 s. */
const retryDelay = (failures: number) => 1000 * 2 ** Math.min(failures, 3)

export function deferred<P extends object>(
	load: () => Promise<ComponentType<P>>,
	Placeholder?: ComponentType<P>,
	{ holdUntilWanted = false }: { holdUntilWanted?: boolean } = {},
): Deferred<P> {
	let part: ComponentType<P> | null = null
	let loading: Promise<void> | null = null
	const listeners = new Set<() => void>()
	const preload = () => {
		loading ??= load().then(
			(loaded) => {
				part = loaded
				for (const listener of [...listeners]) listener()
			},
			(error: unknown) => {
				// A failed chunk (offline, a flaky network) is asked for again: see Part's retry.
				loading = null
				throw error
			},
		)
		return loading
	}
	const subscribe = (listener: () => void) => {
		listeners.add(listener)
		return () => listeners.delete(listener)
	}
	const useLoaded = () => useSyncExternalStore(subscribe, () => part)
	function Part({ when = false, onLoadError, ...props }: P & WhenProps) {
		const Loaded = useLoaded()
		const [failures, setFailures] = useState(0)
		const [wanted, setWanted] = useState(when)
		if (when && !wanted) setWanted(true)
		const failed = useEffectEvent(() => onLoadError?.())
		useEffect(() => {
			if (!when || Loaded) return
			let timer: ReturnType<typeof setTimeout> | undefined
			let live = true
			preload().catch(() => {
				if (!live) return
				failed()
				timer = setTimeout(() => setFailures((n) => n + 1), retryDelay(failures))
			})
			return () => {
				live = false
				clearTimeout(timer)
			}
		}, [when, Loaded, failures])
		if (Loaded && (wanted || when || !holdUntilWanted)) return <Loaded {...(props as P)} />
		return Placeholder ? <Placeholder {...(props as P)} /> : null
	}
	return Object.assign(Part, { preload, useReady: () => useLoaded() !== null })
}

/** Loads the given parts once the page is idle (Safari has no requestIdleCallback: a short timer). */
export function useIdlePreload(parts: ReadonlyArray<{ preload(): Promise<void> }>) {
	useEffect(() => {
		const run = () => {
			for (const part of parts) part.preload().catch(() => undefined)
		}
		if ("requestIdleCallback" in window) {
			const handle = window.requestIdleCallback(run, { timeout: 2000 })
			return () => window.cancelIdleCallback(handle)
		}
		const handle = setTimeout(run, 300)
		return () => clearTimeout(handle)
	}, [parts])
}
