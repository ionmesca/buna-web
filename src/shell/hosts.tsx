// What the shell gives the runner (src/app/providers.tsx › ShellHosts): the confirm dialog, the
// acknowledgement sink (P0.2's Toaster, one at a time, replaced by operation id), the router's
// navigate, and whether Chat is on screen. Built once at boot, before the runner exists; the runner
// is bound afterwards so Undo can run `undo_run` through it like any other caller. The dialog and
// the toast host load after first paint (deferred.tsx): when idle, or on the first question or
// acknowledgement, which then waits for them. A question that cannot load is a no, and says so
// (LoadTrouble.tsx); acknowledgements wait for a toast host that cannot load yet, which is asked for
// again on each new one, on a backoff, and when the connection returns.
import { useEffect, useSyncExternalStore } from "react"
import { type Ack, type AckSink, type ConfirmRequest, type Runner, UNDO_ACTION } from "@/actions"
import type { ScreenContextReader } from "@/context"
import { deferred, useIdlePreload } from "./deferred"
import { couldNotOpen } from "./LoadTrouble"
import { shellUi } from "./ui-store"

const ConfirmDialog = deferred(
	() => import("@/design-system/components/ConfirmDialog"),
	(module) => module.ConfirmDialog,
)

type ToastModule = typeof import("@/design-system/components/Toast")

/** The toast host, loaded after first paint. Base UI's manager drops a toast nobody is subscribed
 *  to yet, so work for the host waits until its provider has mounted (its effects run before the
 *  host's own), then runs at once. While work waits the host is wanted, so a failed load is asked
 *  for again (deferred.tsx), and each new acknowledgement asks at once. */
function createToastHost(loadToasts: () => Promise<ToastModule>) {
	let ready: ToastModule | null = null
	const waiting: Array<(module: ToastModule) => void> = []
	const listeners = new Set<() => void>()
	const subscribe = (listener: () => void) => {
		listeners.add(listener)
		return () => listeners.delete(listener)
	}
	const Host = deferred(
		loadToasts,
		(module) =>
			function ToastHost() {
				useEffect(() => {
					ready = module
					for (const work of waiting.splice(0)) work(module)
				}, [])
				return <module.Toaster />
			},
	)
	return {
		Host,
		View() {
			const wanted = useSyncExternalStore(subscribe, () => waiting.length > 0)
			return <Host when={wanted} />
		},
		withToasts(work: (module: ToastModule) => void) {
			if (ready) return work(ready)
			waiting.push(work)
			for (const listener of [...listeners]) listener()
			Host.preload().catch(() => undefined)
		},
	}
}

/** What a confirm dialog says. An action may carry its own (`confirmCopy`, S10's decision
 *  2026-10-04-s10-confirm-copy, until the field joins ActionDef); otherwise a generic question. */
export interface ConfirmCopy {
	title: string
	description: string
	confirmLabel: string
	tone: "destructive" | "affirmative"
}

type ConfirmCopyFn = (input: Record<string, unknown>, screen: ScreenContextReader) => ConfirmCopy

export function confirmCopyFor(request: ConfirmRequest, screen: ScreenContextReader): ConfirmCopy {
	const own = (request.def as { confirmCopy?: ConfirmCopyFn }).confirmCopy
	if (own) return own(request.input, screen)
	const { def } = request
	return {
		title: `${def.title}?`,
		description:
			def.risk === "destructive-write" ? "This can't be undone." : "Check before going ahead.",
		confirmLabel: def.title,
		tone: def.risk === "destructive-write" ? "destructive" : "affirmative",
	}
}

interface PendingConfirm {
	copy: ConfirmCopy
	answer(yes: boolean): void
}

export interface ShellHostsHandle {
	hosts: {
		confirm(request: ConfirmRequest): Promise<boolean>
		acks: AckSink
		navigate(to: string): void
		chatMounted(): boolean
	}
	bindRunner(runner: Runner): void
	/** Mount once inside the providers: the toast viewport and the confirm dialog. */
	View(): React.JSX.Element
}

/** The confirm dialog as a host: one question at a time; a newer one answers the older "no". */
function createConfirmHost(screen: ScreenContextReader) {
	let pending: PendingConfirm | null = null
	const listeners = new Set<() => void>()
	const setPending = (next: PendingConfirm | null) => {
		pending = next
		for (const listener of [...listeners]) listener()
	}
	const confirm = (request: ConfirmRequest) =>
		new Promise<boolean>((resolve) => {
			pending?.answer(false)
			// Copy that cannot be built is a no: the runner treats a failed host as cancel.
			const copy = confirmCopyFor(request, screen)
			setPending({
				copy,
				answer: (yes) => {
					setPending(null)
					resolve(yes)
				},
			})
		})
	function ConfirmHost() {
		const current = useSyncExternalStore(
			(listener) => {
				listeners.add(listener)
				return () => listeners.delete(listener)
			},
			() => pending,
		)
		if (!current) return null
		return (
			<ConfirmDialog
				when
				onLoadError={couldNotOpen(() => current.answer(false))}
				open
				onOpenChange={(open) => {
					if (!open) current.answer(false)
				}}
				{...current.copy}
				onConfirm={() => current.answer(true)}
			/>
		)
	}
	return { confirm, ConfirmHost }
}

/** Acknowledgements on P0.2's Toaster; Undo runs `undo_run` through the bound runner. */
function createAckSink(
	runner: () => Runner | null,
	withToasts: ReturnType<typeof createToastHost>["withToasts"],
): AckSink {
	// Which toast belongs to which operation, so a pending line can be taken down by its run.
	const toastOf = new Map<string, string>()
	// Only the newest acknowledgement may show (one at a time, a newer one replaces the older); one
	// still waiting for the host is dropped when a newer one comes or its run takes it down.
	let newest = 0
	let waitingFor: string | null = null
	return {
		show(ack: Ack) {
			const ticket = ++newest
			waitingFor = ack.operationId
			const undo = ack.undo
			withToasts(({ showToast }) => {
				if (ticket !== newest) return
				waitingFor = null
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
				return
			}
			const id = toastOf.get(operationId)
			if (!id) return
			withToasts(({ toast }) => toast.close(id))
			toastOf.delete(operationId)
		},
	}
}

export function createShellHosts(
	navigate: (to: string) => void,
	screen: ScreenContextReader,
	/** The toast module (tests pass one that fails until they say otherwise). */
	loadToasts: () => Promise<ToastModule> = () => import("@/design-system/components/Toast"),
): ShellHostsHandle {
	let runner: Runner | null = null
	const { confirm, ConfirmHost } = createConfirmHost(screen)
	const toasts = createToastHost(loadToasts)
	const afterPaint = [ConfirmDialog, toasts.Host]
	return {
		hosts: {
			confirm,
			acks: createAckSink(() => runner, toasts.withToasts),
			navigate,
			chatMounted: () => shellUi.get().chatMounted > 0,
		},
		bindRunner(next) {
			runner = next
		},
		View() {
			useIdlePreload(afterPaint)
			return (
				<>
					<toasts.View />
					<ConfirmHost />
				</>
			)
		},
	}
}
