// The in-place change acknowledgement (native ReceiptStrip.swift): the first row of the affected
// room's list after a receipt is opened, with Undo and a quiet ✕. It is the anchored placement of
// AckBar. It lives in the document flow, so it scrolls away with the list, and it never navigates.
// A newer receipt replaces it: key it on the receipt id and it enters again.
import { clsx } from "cn/lite"
import { AckBar } from "./AckBar"

export interface ReceiptStripProps {
	/** The change summary, one line ("Fri dinner · Tomato rice with crispy chickpeas"). */
	summary: string
	/** Undo, offered only when the change is reversible. */
	onUndo?: () => void
	/** The Undo is running. */
	undoing?: boolean
	onDismiss: () => void
	className?: string
}

export function ReceiptStrip({
	summary,
	onUndo,
	undoing,
	onDismiss,
	className,
}: ReceiptStripProps) {
	return (
		<AckBar
			placement="anchored"
			aria-label={`Change: ${summary}`}
			message={summary}
			action={onUndo ? { label: "Undo", onAction: onUndo, working: undoing } : undefined}
			onDismiss={onDismiss}
			className={clsx(
				// Enter from just above (native move(edge: .top)), on the snappy selection spring.
				"transition-[opacity,translate] duration-(--dur-snappy-selection) ease-snappy",
				"starting:-translate-y-(--rise-sm) starting:opacity-0",
				className,
			)}
		/>
	)
}
