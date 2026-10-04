// What the shell gives the runner (src/app/providers.tsx › ShellHosts): the confirm dialog, the
// acknowledgement sink (P0.2's Toaster, one at a time, replaced by operation id), the router's
// navigate, and whether Chat is on screen. Built once at boot, before the runner exists; the runner
// is bound afterwards so Undo can run `undo_run` through it like any other caller.
import { useSyncExternalStore } from "react"
import { type Ack, type AckSink, type ConfirmRequest, type Runner, UNDO_ACTION } from "@/actions"
import { ConfirmDialog } from "@/design-system/components/ConfirmDialog"
import { showToast, Toaster, toast } from "@/design-system/components/Toast"
import { shellUi } from "./ui-store"

interface PendingConfirm {
	request: ConfirmRequest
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
function createConfirmHost() {
	let pending: PendingConfirm | null = null
	const listeners = new Set<() => void>()
	const setPending = (next: PendingConfirm | null) => {
		pending = next
		for (const listener of [...listeners]) listener()
	}
	const confirm = (request: ConfirmRequest) =>
		new Promise<boolean>((resolve) => {
			pending?.answer(false)
			setPending({
				request,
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
		const { def } = current.request
		return (
			<ConfirmDialog
				open
				onOpenChange={(open) => {
					if (!open) current.answer(false)
				}}
				title={`${def.title}?`}
				description="This can't be undone."
				confirmLabel={def.title}
				tone={def.risk === "destructive-write" ? "destructive" : "affirmative"}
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

export function createShellHosts(navigate: (to: string) => void): ShellHostsHandle {
	let runner: Runner | null = null
	const { confirm, ConfirmHost } = createConfirmHost()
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
