// The acknowledgement sink (P0.2's Toaster, one at a time, replaced by operation id) and the toast
// host it shows on (hosts.tsx builds both). The host loads after first paint (deferred.tsx), so an
// acknowledgement that comes first waits for it; while one waits, a host that failed is asked for
// again on each new acknowledgement, on a backoff, and when the connection returns.
import { useEffect, useSyncExternalStore } from "react"
import { type Ack, type AckSink, type Runner, UNDO_ACTION } from "@/actions"
import { deferred, onlyReloadMends } from "./deferred"
import { couldNotOpen } from "./LoadTrouble"

export type ToastModule = typeof import("@/design-system/components/Toast")

/** The toast host, loaded after first paint. Base UI's manager drops a toast nobody is subscribed
 *  to yet, so work for the host waits until its provider has mounted (its effects run before the
 *  host's own), then runs at once. While work waits the host is wanted, so a failed load is asked
 *  for again (deferred.tsx), and each new acknowledgement asks at once; work dropped meanwhile (a
 *  newer acknowledgement, its run's dismiss) stops the asking when nothing else waits. A host only
 *  a reload can mend says so, with Reload (LoadTrouble.tsx). */
export function createToastHost(loadToasts: () => Promise<ToastModule>) {
	let ready: ToastModule | null = null
	const waiting = new Set<(module: ToastModule) => void>()
	const listeners = new Set<() => void>()
	const changed = () => {
		for (const listener of [...listeners]) listener()
	}
	const subscribe = (listener: () => void) => {
		listeners.add(listener)
		return () => listeners.delete(listener)
	}
	// A module without its Toaster is someone else's exports (deferred.tsx): nothing to pick.
	const Host = deferred(loadToasts, (module) => {
		const Toaster: ToastModule["Toaster"] | undefined = module.Toaster
		if (!Toaster) return undefined
		return function ToastHost() {
			useEffect(() => {
				ready = module
				const work = [...waiting]
				waiting.clear()
				changed()
				for (const run of work) run(module)
			}, [])
			return <Toaster />
		}
	})
	// A host only a reload can mend says so once for each acknowledgement it cannot show, whichever
	// asked last: the host's own retry, or the acknowledgement itself.
	const sayReload = couldNotOpen(() => {})
	const told = new WeakSet<object>()
	const cannotShow = (error: unknown) => {
		if (!onlyReloadMends(error) || [...waiting].every((work) => told.has(work))) return
		for (const work of waiting) told.add(work)
		sayReload(error)
	}
	return {
		Host,
		View() {
			const wanted = useSyncExternalStore(subscribe, () => waiting.size > 0)
			return <Host when={wanted} onLoadError={cannotShow} />
		},
		/** Runs `work` once the host is up. The returned function drops it while it still waits. */
		withToasts(work: (module: ToastModule) => void): () => void {
			if (ready) {
				work(ready)
				return () => {}
			}
			waiting.add(work)
			changed()
			Host.preload().catch(cannotShow)
			return () => {
				if (waiting.delete(work)) changed()
			}
		},
	}
}

/** Acknowledgements on P0.2's Toaster; Undo runs `undo_run` through the bound runner. */
export function createAckSink(
	runner: () => Runner | null,
	withToasts: ReturnType<typeof createToastHost>["withToasts"],
): AckSink {
	// Which toast belongs to which operation, so a pending line can be taken down by its run.
	const toastOf = new Map<string, string>()
	// Only the newest acknowledgement may show (one at a time, a newer one replaces the older); one
	// still waiting for the host is dropped when a newer one comes or its run takes it down.
	let newest = 0
	let waitingFor: string | null = null
	let dropWaiting = () => {}
	return {
		show(ack: Ack) {
			const ticket = ++newest
			dropWaiting()
			waitingFor = ack.operationId
			const undo = ack.undo
			dropWaiting = withToasts(({ showToast }) => {
				if (ticket !== newest) return
				waitingFor = null
				dropWaiting = () => {}
				const id = showToast(
					undo
						? {
								message: ack.message,
								actionLabel: "Undo",
								onAction: () => void runner()?.run(UNDO_ACTION, undo.input, { source: "pointer" }),
							}
						: { message: ack.message },
				)
				toastOf.clear()
				toastOf.set(ack.operationId, id)
			})
		},
		dismiss(operationId) {
			if (waitingFor === operationId) {
				newest++
				waitingFor = null
				dropWaiting()
				dropWaiting = () => {}
				return
			}
			const id = toastOf.get(operationId)
			if (!id) return
			withToasts(({ toast }) => toast.close(id))
			toastOf.delete(operationId)
		},
	}
}
