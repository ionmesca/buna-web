// Shell parts nobody sees at first paint (the palette, sheets, the confirm dialog, the toast host)
// stay out of the first load (docs/decisions/2026-10-04-int-bundle.md). Each loads the first time
// it is wanted, or once the page is idle after the first paint, whichever comes first, and then
// stays mounted, so its own open and close motion run exactly as before. Until it has loaded it
// renders nothing (these parts are closed at first paint), or its placeholder: the same trigger
// with the same press for a part with a visible one. A placeholder that draws a trigger stays until
// the part is first wanted (`holdUntilWanted`), so an idle load never swaps a button out from under
// a pointer or the keyboard focus. A load that fails is told to whoever wanted the part (an overlay
// closes and says so, LoadTrouble.tsx) and asked for again while it is still wanted.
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
	onLoadError?: (error: unknown) => void
}

export interface Deferred<P extends object> {
	/** Renders the part once loaded. */
	(props: P & WhenProps): React.JSX.Element | null
	/** Starts loading (idempotent); resolves once the part can render. */
	preload(): Promise<void>
	/** Whether the part has loaded (what it covers can hide only once it can draw). */
	useReady(): boolean
}

/** A failed load asked for again while still wanted: 1 s, 2 s, 4 s, then every 8 s, and at once
 *  when the connection returns. */
const retryDelay = (failures: number) => 1000 * 2 ** Math.min(failures, 3)

/** The module a failed dynamic import named (Chromium's and Firefox's words; Safari names none). */
const failedModule = (error: unknown) =>
	String(error).match(/dynamically imported module: (\S+)/)?.[1] ?? null

const reloadOnly = new WeakSet<object>()
/** A failure only a reload can mend: asking again fails at once, without the network. */
export const onlyReloadMends = (error: unknown) =>
	typeof error === "object" && error !== null && reloadOnly.has(error)

/**
 * `load` imports the part's module and `pick` takes the part from it (or nothing, from a module
 * that does not hold it). Chromium remembers a failed module fetch for the page's life, so asking
 * `load` again would fail at once: a retry asks for the URL the failure named with a query added.
 * That fresh copy counts only if the part is in it under its own name, as in a part's own chunk.
 * A chunk shared with other code exports build names, and a second copy of it would split shared
 * code, so then only a reload mends it. Safari names no URL and fetches again (vite.config.ts).
 */
export function deferred<M, P extends object>(
	load: () => Promise<M>,
	pick: (module: M) => ComponentType<P> | undefined,
	Placeholder?: ComponentType<P>,
	{ holdUntilWanted = false }: { holdUntilWanted?: boolean } = {},
): Deferred<P> {
	let part: ComponentType<P> | null = null
	let loading: Promise<void> | null = null
	let failedUrl: string | null = null
	let retries = 0
	let gone: Error | null = null
	const listeners = new Set<() => void>()
	const fetchPart = async (): Promise<ComponentType<P>> => {
		if (gone) throw gone
		if (!failedUrl) {
			const found = pick(await load())
			if (!found) throw new Error("deferred: the module `load` gave does not hold the part")
			return found
		}
		const found = pick(await import(/* @vite-ignore */ `${failedUrl}?retry=${++retries}`))
		if (found) return found
		gone = new TypeError(`Failed to fetch dynamically imported module: ${failedUrl}`)
		reloadOnly.add(gone)
		throw gone
	}
	const preload = () => {
		loading ??= fetchPart().then(
			(found) => {
				part = found
				for (const listener of [...listeners]) listener()
			},
			(error: unknown) => {
				loading = null
				failedUrl ??= failedModule(error)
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
		const failed = useEffectEvent((error: unknown) => onLoadError?.(error))
		useEffect(() => {
			if (!when || Loaded) return
			let timer: ReturnType<typeof setTimeout> | undefined
			let live = true
			const again = () => setFailures((n) => n + 1)
			preload().catch((error: unknown) => {
				if (!live) return
				failed(error)
				if (onlyReloadMends(error)) return
				timer = setTimeout(again, retryDelay(failures))
				window.addEventListener("online", again)
			})
			return () => {
				live = false
				clearTimeout(timer)
				window.removeEventListener("online", again)
			}
		}, [when, Loaded, failures])
		if (Loaded && (wanted || when || !holdUntilWanted)) return <Loaded {...(props as P)} />
		return Placeholder ? <Placeholder {...(props as P)} /> : null
	}
	return Object.assign(Part, { preload, useReady: () => useLoaded() !== null })
}

/** Runs `run` once the page is idle (Safari has no requestIdleCallback: a short timer). Returns the
 *  way to call it off. */
export function whenIdle(run: () => void): () => void {
	if ("requestIdleCallback" in window) {
		const handle = window.requestIdleCallback(run, { timeout: 2000 })
		return () => window.cancelIdleCallback(handle)
	}
	const handle = setTimeout(run, 300)
	return () => clearTimeout(handle)
}

/** Loads the given parts once the page is idle. */
export function useIdlePreload(parts: ReadonlyArray<{ preload(): Promise<void> }>) {
	useEffect(
		() =>
			whenIdle(() => {
				for (const part of parts) part.preload().catch(() => undefined)
			}),
		[parts],
	)
}
