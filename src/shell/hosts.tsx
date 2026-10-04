// What the shell gives the runner (src/app/providers.tsx › ShellHosts): the confirm dialog, the
// acknowledgement sink (P0.2's Toaster, one at a time, replaced by operation id), the router's
// navigate, and whether Chat is on screen. Built once at boot, before the runner exists; the runner
// is bound afterwards so Undo can run `undo_run` through it like any other caller.
import { useSyncExternalStore } from "react"
import { type Ack, type AckSink, type ConfirmRequest, type Runner, UNDO_ACTION } from "@/actions"
import type { ScreenContextReader } from "@/context"
import { ConfirmDialog } from "@/design-system/components/ConfirmDialog"
import { showToast, Toaster, toast } from "@/design-system/components/Toast"
import { shellUi } from "./ui-store"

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
function createAckSink(runner: () => Runner | null): AckSink {
	// Which toast belongs to which operation, so a pending line can be taken down by its run.
	const toastOf = new Map<string, string>()
	return {
		show(ack: Ack) {
			const undo = ack.undo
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
		},
		dismiss(operationId) {
			const id = toastOf.get(operationId)
			if (!id) return
			toast.close(id)
			toastOf.delete(operationId)
		},
	}
}

export function createShellHosts(
	navigate: (to: string) => void,
	screen: ScreenContextReader,
): ShellHostsHandle {
	let runner: Runner | null = null
	const { confirm, ConfirmHost } = createConfirmHost(screen)
	return {
		hosts: {
			confirm,
			acks: createAckSink(() => runner),
			navigate,
			chatMounted: () => shellUi.get().chatMounted > 0,
		},
		bindRunner(next) {
			runner = next
		},
		View() {
			return (
				<>
					<Toaster />
					<ConfirmHost />
				</>
			)
		},
	}
}
