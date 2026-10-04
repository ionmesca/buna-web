// Shell parts nobody sees at first paint (the palette, sheets, the confirm dialog, the toast host)
// stay out of the first load (docs/decisions/2026-10-04-int-bundle.md). Each loads the first time
// it is wanted, or once the page is idle after the first paint, whichever comes first, and then
// stays mounted, so its own open and close motion run exactly as before. Until it has loaded it
// renders nothing (these parts are closed at first paint), or a placeholder for a part with a
// visible trigger: the same button, which asks for the part when pressed.
import { type ComponentType, useEffect, useSyncExternalStore } from "react"

export interface Deferred<P extends object> {
	/** Renders the part once loaded; `when` asks for it now (an open sheet, a pending question). */
	(props: P & { when?: boolean }): React.JSX.Element | null
	/** Starts loading (idempotent); resolves once the part can render. */
	preload(): Promise<void>
}

export function deferred<P extends object>(
	load: () => Promise<ComponentType<P>>,
	Placeholder?: ComponentType<P>,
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
				// A failed chunk (offline, a new deploy) is asked for again on the next want.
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
	function Part({ when = false, ...props }: P & { when?: boolean }) {
		const Loaded = useSyncExternalStore(subscribe, () => part)
		useEffect(() => {
			if (when && !Loaded) preload().catch(() => undefined)
		}, [when, Loaded])
		if (Loaded) return <Loaded {...(props as P)} />
		return Placeholder ? <Placeholder {...(props as P)} /> : null
	}
	return Object.assign(Part, { preload })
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
