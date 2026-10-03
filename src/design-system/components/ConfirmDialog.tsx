// The Buna confirm: native ActionDrawer's confirm on the alert-dialog primitive. A question title,
// one line of consequence, then a warm card of rows: the confirm (error ink when destructive,
// ordinary ink otherwise, as native ships it) and Cancel. The one-button variant drops Cancel for
// a ✕ in the corner. Confirming closes the dialog and calls `onConfirm`; Esc and ✕ cancel.
import { useRef } from "react"
import {
	AlertDialog,
	AlertDialogClose,
	AlertDialogCloseButton,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogHeader,
	AlertDialogTitle,
} from "../primitives/alert-dialog"
import { cn } from "../primitives/cn"

export interface ConfirmDialogProps {
	/** A question, no terminal period ("Remove recipe?"). */
	title: string
	/** One line: what happens and whether it can be undone. */
	description: string
	/** The verb ("Remove from library"). */
	confirmLabel: string
	/** `destructive` paints the confirm in error ink. Default `destructive`. */
	tone?: "destructive" | "affirmative"
	onConfirm: () => void
	open: boolean
	onOpenChange: (open: boolean) => void
	/** `cancel`: a Cancel row under the confirm. `close`: one button plus a ✕ in the corner. */
	dismiss?: "cancel" | "close"
}

export function ConfirmDialog({
	title,
	description,
	confirmLabel,
	tone = "destructive",
	onConfirm,
	open,
	onOpenChange,
	dismiss = "cancel",
}: ConfirmDialogProps) {
	const withClose = dismiss === "close"
	// A destructive confirm never takes first focus: Enter must not delete. Cancel (or the ✕) does.
	const cancelRef = useRef<HTMLButtonElement>(null)
	return (
		<AlertDialog open={open} onOpenChange={onOpenChange}>
			<AlertDialogContent
				data-tone={tone}
				data-dismiss={dismiss}
				initialFocus={tone === "destructive" && !withClose ? cancelRef : undefined}
			>
				<AlertDialogHeader>
					<AlertDialogTitle className={cn(withClose && "pt-sm")}>{title}</AlertDialogTitle>
					{withClose && <AlertDialogCloseButton />}
				</AlertDialogHeader>
				<AlertDialogDescription>{description}</AlertDialogDescription>
				<div className="mt-sm flex flex-col overflow-hidden rounded-card bg-card shadow-hairline [&>*+*]:border-t-(length:--hairline) [&>*+*]:border-divider">
					<AlertDialogClose
						variant="row"
						className={cn(tone === "destructive" && "text-error-ink")}
						onClick={onConfirm}
					>
						{confirmLabel}
					</AlertDialogClose>
					{!withClose && (
						<AlertDialogClose ref={cancelRef} variant="row">
							Cancel
						</AlertDialogClose>
					)}
				</div>
			</AlertDialogContent>
		</AlertDialog>
	)
}
