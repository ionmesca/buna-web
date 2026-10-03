// The Buna confirm: native ActionDrawer's confirm (ActionDrawer.swift) on the alert-dialog
// primitive. Header: the question (rowTitle) left, the card-circle ✕ right, always. The message
// (subtitle, secondary ink) under it. Then a warm card of rows: the confirm (error ink and a trash
// glyph when destructive, ordinary ink otherwise, as native ships it) and Cancel. The one-button
// variant drops Cancel. Confirming closes the dialog and calls `onConfirm`; Esc, ✕, Cancel cancel.
import { Icon } from "../icons/Icon"
import {
	AlertDialog,
	AlertDialogClose,
	AlertDialogCloseButton,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogHeader,
	AlertDialogTitle,
} from "../primitives/alert-dialog"

export interface ConfirmDialogProps {
	/** A question, no terminal period ("Remove recipe?"). */
	title: string
	/** One line: what happens and whether it can be undone. */
	description: string
	/** The verb ("Remove from library"). */
	confirmLabel: string
	/** `destructive` paints the confirm in error ink with a trash glyph. Default `destructive`. */
	tone?: "destructive" | "affirmative"
	onConfirm: () => void
	open: boolean
	onOpenChange: (open: boolean) => void
	/** `cancel`: a Cancel row under the confirm. `close`: the confirm alone (the ✕ always shows). */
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
	const destructive = tone === "destructive"
	return (
		// The ✕ is first in the popup, so it takes first focus: Enter never confirms by accident.
		<AlertDialog open={open} onOpenChange={onOpenChange}>
			<AlertDialogContent data-tone={tone} data-dismiss={dismiss} className="gap-md">
				<AlertDialogHeader>
					<AlertDialogTitle className="pt-sm">{title}</AlertDialogTitle>
					<AlertDialogCloseButton />
				</AlertDialogHeader>
				<AlertDialogDescription>{description}</AlertDialogDescription>
				<div className="mt-sm flex flex-col overflow-hidden rounded-card bg-card shadow-hairline [&>*+*]:border-t-(length:--hairline) [&>*+*]:border-divider">
					<AlertDialogClose
						variant="row"
						className={destructive ? "text-error-ink" : undefined}
						onClick={onConfirm}
					>
						{confirmLabel}
						{destructive && <Icon name="delete" size="lg" />}
					</AlertDialogClose>
					{dismiss === "cancel" && <AlertDialogClose variant="row">Cancel</AlertDialogClose>}
				</div>
			</AlertDialogContent>
		</AlertDialog>
	)
}
