// The toast: Base UI Toast (timers, queue, swipe, the polite "Notifications" live region) wearing
// the one floating acknowledgement face, AckBar (native Toast is AcknowledgementBar.floating).
// One at a time; a newer toast replaces the older. 3.4 s, 6 s when it carries a verb (Undo), so
// the verb can be reached; timers pause on hover and focus. Swipe down to dismiss.
import { Toast as ToastPrimitive } from "@base-ui/react/toast"
import { cn } from "../cn"
import { AckBar } from "./AckBar"

export const TOAST_TIMEOUT = 3400
export const TOAST_ACTION_TIMEOUT = 6000

/** A separate manager (stories, tests, a nested host). The app uses the shared `toast`. */
const createToastManager = ToastPrimitive.createToastManager
const toast = createToastManager()

type ToastManager = ReturnType<typeof createToastManager>

export interface ToastInput {
	/** What just happened, in sentence case, no terminal period ("Recipe archived"). */
	message: string
	/** The one verb, usually "Undo". */
	actionLabel?: string
	onAction?: () => void
}

interface ToastData {
	action?: { label: string; onAction: () => void }
}

/** The toast each manager is showing. A newer toast closes it: Base UI's `limit` only hides older
 * toasts, so dismissing the newer one would bring back a stale Undo. */
const current = new WeakMap<ToastManager, string>()

/** Show the acknowledgement, replacing any shown one. Returns its id (close it early with
 *  `toast.close(id)`). */
function showToast(
	{ message, actionLabel, onAction }: ToastInput,
	manager: ToastManager = toast,
): string {
	let id = ""
	// Tapping the verb runs it, then dismisses (native Toast).
	const action =
		actionLabel && onAction
			? {
					label: actionLabel,
					onAction: () => {
						onAction()
						manager.close(id)
					},
				}
			: undefined
	const previous = current.get(manager)
	if (previous) manager.close(previous)
	id = manager.add<ToastData>({
		title: message,
		timeout: action ? TOAST_ACTION_TIMEOUT : TOAST_TIMEOUT,
		data: { action },
	})
	current.set(manager, id)
	return id
}

// AckBar owns the face and its enter (`@starting-style`) and exit (`data-ending-style`) motion.
// The host adds stacking, the limited state and the swipe release: a swiped toast keeps going.
const HOST = cn(
	"pointer-events-auto [grid-area:1/1] outline-offset-2 select-none data-limited:opacity-0",
	"data-ending-style:data-[swipe-direction=down]:translate-y-[calc(var(--toast-swipe-movement-y)+100%)]",
)

function ToastList() {
	const { toasts } = ToastPrimitive.useToastManager()
	return toasts.map((item) => {
		const message = String(item.title ?? "")
		const data = item.data as ToastData | undefined
		return (
			<ToastPrimitive.Root
				key={item.id}
				toast={item}
				swipeDirection="down"
				aria-label={message}
				data-slot="toast"
				className={HOST}
				render={<AckBar placement="floating" message={message} action={data?.action} />}
			/>
		)
	})
}

/** Mount once (the shell's acknowledgement host). Phone: above the floating bar, or at the foot
 *  where there is none; desktop: bottom centre of the content column (shell.css says where that is). */
function Toaster({
	children,
	className,
	toastManager = toast,
	...props
}: ToastPrimitive.Provider.Props & { className?: string }) {
	return (
		<ToastPrimitive.Provider
			toastManager={toastManager}
			limit={1}
			timeout={TOAST_TIMEOUT}
			{...props}
		>
			{children}
			<ToastPrimitive.Portal>
				<ToastPrimitive.Viewport
					data-slot="toast-viewport"
					className={cn(
						// One column the lane's width (minmax(0, 1fr)): an auto column grows to the message's
						// unwrapped width, so a long toast ran off a phone instead of truncating.
						"pointer-events-none fixed inset-x-(--chrome-edge-inset) z-50 grid grid-cols-1 justify-items-center outline-none",
						"bottom-[calc(var(--chrome-footprint,calc(var(--chrome-height)+var(--chrome-bottom-inset)))+var(--chrome-stack-gap)+env(safe-area-inset-bottom))]",
						"desktop:right-[calc(var(--content-right,0px)+var(--spacing-lg))] desktop:bottom-xxl desktop:left-[calc(var(--content-left,0px)+var(--spacing-lg))]",
						className,
					)}
				>
					<ToastList />
				</ToastPrimitive.Viewport>
			</ToastPrimitive.Portal>
		</ToastPrimitive.Provider>
	)
}

export { createToastManager, showToast, Toaster, toast }
