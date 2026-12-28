// The toast: UI SDK Toast (timers, queue, swipe, the polite announcement, over any open sheet)
// wearing the one floating acknowledgement face, AckBar (native Toast is AcknowledgementBar.floating).
// One at a time; a newer toast replaces the older. 3.4 s, 6 s when it carries a verb (Undo), so
// the verb can be reached; timers pause on hover and focus. Swipe down to dismiss.
import { createToaster, Toast, ToastRegion, toast } from "@ui-sdk/react/toast"
import type { ComponentProps } from "react"
import { cn } from "../cn"
import { type AckAction, AckBar } from "./AckBar"

export const TOAST_TIMEOUT = 3400
export const TOAST_ACTION_TIMEOUT = 6000

/** The app uses the shared `toast`; stories, tests and a nested host make their own. */
type ToastQueue = typeof toast

export interface ToastInput {
	/** What just happened, in sentence case, no terminal period ("Recipe archived"). */
	message: string
	/** The one verb, usually "Undo". */
	actionLabel?: string
	onAction?: () => void
}

/** The toast each queue is showing. A newer toast closes it: left in the queue it would only wait for
 *  room, and dismissing the newer one would bring back a stale Undo. */
const current = new WeakMap<ToastQueue, string>()

/** Show the acknowledgement, replacing any shown one. Returns its id (close it early with
 *  `toast.dismiss(id)`). */
function showToast(
	{ message, actionLabel, onAction }: ToastInput,
	queue: ToastQueue = toast,
): string {
	let id = ""
	// Tapping the verb runs it, then dismisses (native Toast).
	const action: AckAction | undefined =
		actionLabel && onAction
			? {
					label: actionLabel,
					onAction: () => {
						onAction()
						queue.dismiss(id)
					},
				}
			: undefined
	const previous = current.get(queue)
	if (previous) queue.dismiss(previous)
	id = queue(message, { duration: action ? TOAST_ACTION_TIMEOUT : TOAST_TIMEOUT, data: action })
	current.set(queue, id)
	return id
}

// AckBar owns the face and its enter (`@starting-style`) and exit (`data-ending-style`) motion.
// The host adds stacking and the swipe: the finger moves it, and once released it keeps going.
const HOST = cn(
	"pointer-events-auto max-w-full select-none rounded-capsule outline-offset-2 [grid-area:1/1]",
	"translate-y-(--toast-swipe-y,0px) transition-[translate] duration-(--dur-toast-exit) ease-out data-swiping:transition-none",
	"data-ending-style:data-[swipe-direction=down]:translate-y-[calc(var(--toast-swipe-y,0px)+100%)]",
)

/** Mount once (the shell's acknowledgement host). Phone: above the floating bar, or at the foot
 *  where there is none; desktop: bottom centre of the content column (shell.css says where that is). */
function Toaster({ className, ...props }: Omit<ComponentProps<typeof ToastRegion>, "children">) {
	return (
		<ToastRegion
			// Beside the page, not in it: an open sheet takes the page from screen readers (page-away.ts), and
			// what was just done in the sheet, with its Undo, is said here.
			container={document.body}
			side="bottom"
			align="center"
			maxVisible={1}
			className={cn(
				"pointer-events-none fixed inset-x-(--chrome-edge-inset) block translate-none outline-none",
				// Not there while it is empty: installed on an iPhone, the strip behind the clock kept the old
				// colour after a change to dark for as long as it was. Words are announced from elsewhere.
				"not-has-[[data-slot=toast]]:hidden",
				"bottom-[calc(var(--chrome-footprint,calc(var(--chrome-height)+var(--chrome-bottom-inset)))+var(--chrome-stack-gap)+env(safe-area-inset-bottom))]",
				"desktop:right-[calc(var(--content-right,0px)+var(--spacing-lg))] desktop:bottom-[calc(max(var(--content-bottom,0px),var(--cook-stack-clear,0px))+var(--spacing-lg))] desktop:left-[calc(var(--content-left,0px)+var(--spacing-lg))]",
				// One column the lane's width (minmax(0, 1fr)): an auto column grows to the message's
				// unwrapped width, so a long toast ran off a phone instead of truncating.
				"*:grid *:grid-cols-1 *:justify-items-center",
				// Over an open phone sheet, or the phone's + panel, it would lie on their own buttons, so it takes
				// the gap above. A sheet keeps its shape when the phone is turned; the + panel is never wide.
				"[body:has([data-shape=drawer][data-open])_&]:top-[calc(env(safe-area-inset-top)+var(--spacing-sm))]",
				"[body:has([data-shape=drawer][data-open])_&]:bottom-auto",
				"max-desktop:[body:has([data-shell=plus][data-open])_&]:top-[calc(env(safe-area-inset-top)+var(--spacing-sm))]",
				"max-desktop:[body:has([data-shell=plus][data-open])_&]:bottom-auto",
				className,
			)}
			{...props}
		>
			{({ title, data }) => (
				<Toast aria-label={String(title)} className={HOST}>
					<AckBar announced message={String(title)} action={data as AckAction | undefined} />
				</Toast>
			)}
		</ToastRegion>
	)
}

export { createToaster, showToast, Toaster, toast }
