// What the shell gives the runner (src/app/providers.tsx › ShellHosts): the confirm dialog, the
// acknowledgement sink (P0.2's Toaster, one at a time, replaced by operation id), the router's
// navigate, and whether Chat is on screen. Built once at boot, before the runner exists; the runner
// is bound afterwards so Undo can run `undo_run` through it like any other caller. The dialog and
// the toast host (acks.tsx) load after first paint (deferred.tsx): when idle, or on the first
// question or acknowledgement, which then waits for them. A question that cannot load is a no, and
// says so (LoadTrouble.tsx).
import { useSyncExternalStore } from "react"
import type { AckSink, ConfirmRequest, Runner, UpdatedRun } from "@/actions"
import type { ScreenContextReader, ScreenContextStore } from "@/context"
import { HoldOpen } from "@/design-system/presence"
import { createAckSink, createToastHost, type ToastModule } from "./acks"
import { deferred, useIdlePreload } from "./deferred"
import { clearLoadTrouble, couldNotOpen, sayUpdated } from "./LoadTrouble"
import { shellUi } from "./ui-store"
import { createUpdateHost } from "./updated"

const ConfirmDialog = deferred(
	() => import("@/design-system/components/ConfirmDialog"),
	(module) => module.ConfirmDialog,
)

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
		updated(run: UpdatedRun): boolean
	}
	bindRunner(runner: Runner): void
	/** At boot, once the runner is bound: runs the navigation a reload after a deploy was for. */
	resumeAfterUpdate(screen: ScreenContextStore): void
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
			// A new question is a new try: a line left by one that could not open goes.
			clearLoadTrouble()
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
		return (
			<HoldOpen value={current}>
				{(asked) => (
					<ConfirmDialog
						when
						onLoadError={couldNotOpen(() => asked.answer(false))}
						open
						onOpenChange={(open) => {
							if (!open) asked.answer(false)
						}}
						{...asked.copy}
						onConfirm={() => asked.answer(true)}
					/>
				)}
			</HoldOpen>
		)
	}
	return { confirm, ConfirmHost }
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
	const update = createUpdateHost({ announce: sayUpdated })
	return {
		hosts: {
			confirm,
			acks: createAckSink(() => runner, toasts.withToasts),
			navigate,
			chatMounted: () => shellUi.get().chatMounted > 0,
			updated: update.updated,
		},
		bindRunner(next) {
			runner = next
		},
		resumeAfterUpdate(screen) {
			if (runner) update.resume(runner, screen)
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
