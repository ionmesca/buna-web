// Buna toast: Base UI Toast as the floating acknowledgement (native Toast / AcknowledgementBar
// `.floating`): a card capsule with a hairline and the bar shadow, one message and at most one verb
// (Undo). One at a time; a newer toast replaces the older. 3.4 s, 6 s when it carries an action;
// timers pause on hover and focus. Swipe down to dismiss. Motion: scout motion.md §4.4.
import { Toast as ToastPrimitive } from "@base-ui/react/toast"
import type * as React from "react"
import { cn } from "./cn"

export const TOAST_TIMEOUT = 3400
export const TOAST_ACTION_TIMEOUT = 6000

/** A separate manager (stories, tests, a nested host). The app uses the shared `toast`. */
const createToastManager = ToastPrimitive.createToastManager
const toast = createToastManager()

export interface ToastInput {
	/** What just happened, in sentence case, no terminal period ("Recipe archived"). */
	message: string
	/** The one verb, usually "Undo". */
	actionLabel?: string
	onAction?: () => void
}

/** Show the acknowledgement. Returns its id (close it early with `toast.close(id)`). */
function showToast(
	{ message, actionLabel, onAction }: ToastInput,
	manager: ReturnType<typeof createToastManager> = toast,
): string {
	let id = ""
	// Tapping the verb runs it, then dismisses (native Toast); Base UI leaves closing to us.
	const actionProps =
		actionLabel && onAction
			? {
					children: actionLabel,
					onClick: () => {
						onAction()
						manager.close(id)
					},
				}
			: undefined
	id = manager.add({
		title: message,
		timeout: actionProps ? TOAST_ACTION_TIMEOUT : TOAST_TIMEOUT,
		actionProps,
	})
	return id
}

const TOAST_FACE = [
	"pointer-events-auto flex min-h-13 max-w-full items-center gap-xs rounded-capsule bg-card py-xs pr-xs pl-xl",
	"text-body text-label-primary shadow-[var(--shadow-hairline),var(--shadow-bar)] outline-offset-2 select-none",
	"[grid-area:1/1]",
].join(" ")

// Enters rising (from below the edge on the phone, `--rise-md` on desktop) on the native spring;
// leaves with a short fade and drop. Swipe follows the finger; a released swipe keeps going.
const TOAST_MOTION = [
	"transition-[opacity,translate] duration-(--dur-morph) ease-snappy",
	"data-starting-style:translate-y-full data-starting-style:opacity-0",
	"desktop:data-starting-style:translate-y-(--rise-md) motion-reduce:data-starting-style:translate-y-0",
	"data-ending-style:translate-y-(--rise-sm) data-ending-style:opacity-0",
	"data-ending-style:duration-(--dur-toast-exit) data-ending-style:ease-out",
	"data-ending-style:data-[swipe-direction=down]:translate-y-[calc(var(--toast-swipe-movement-y)+100%)]",
	"data-limited:opacity-0",
].join(" ")

function ToastAction({
	className,
	...props
}: ToastPrimitive.Action.Props & { className?: string }) {
	return (
		<ToastPrimitive.Action
			data-slot="toast-action"
			className={cn(
				"relative min-h-(--touch-target) shrink-0 rounded-capsule px-md text-row-title text-label-primary",
				"transition-[background-color,scale] duration-(--dur-press) ease-out hover:bg-fill-hover",
				"active:scale-(--press-scale)",
				className,
			)}
			{...props}
		/>
	)
}

function ToastList() {
	const { toasts } = ToastPrimitive.useToastManager()
	return toasts.map((item) => (
		<ToastPrimitive.Root
			key={item.id}
			toast={item}
			swipeDirection="down"
			data-slot="toast"
			className={cn(TOAST_FACE, TOAST_MOTION, !item.actionProps && "pr-xl")}
		>
			<ToastPrimitive.Title className="min-w-0 truncate py-sm" />
			{item.actionProps && <ToastAction />}
		</ToastPrimitive.Root>
	))
}

/** Mount once (the shell's acknowledgement host). Mobile: above the floating bar; desktop:
 *  bottom centre. */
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
						"pointer-events-none fixed inset-x-lg z-50 grid justify-items-center outline-none",
						"bottom-[calc(var(--chrome-height)+var(--chrome-bottom-inset)+var(--chrome-stack-gap)+env(safe-area-inset-bottom))]",
						"desktop:bottom-xxl",
						className,
					)}
				>
					<ToastList />
				</ToastPrimitive.Viewport>
			</ToastPrimitive.Portal>
		</ToastPrimitive.Provider>
	)
}

export type ToasterProps = React.ComponentProps<typeof Toaster>
export { createToastManager, showToast, Toaster, toast }
