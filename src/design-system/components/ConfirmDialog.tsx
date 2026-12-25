// The Buna confirm: native ActionDrawer's confirm (ActionDrawer.swift) on the one sheet. Header: the
// question (rowTitle) and its message (subtitle, secondary ink) left, the card-circle ✕ right,
// always. Then a warm card of rows: the confirm (error ink and a trash glyph when destructive,
// ordinary ink otherwise, as native ships it) and Cancel. The one-button variant drops Cancel.
// Confirming closes the dialog and calls `onConfirm`; Esc, ✕, Cancel and a swipe down cancel.
import { Icon } from "../icons/Icon"
import { Button } from "../primitives/button"
import {
	Drawer,
	DrawerClose,
	DrawerContent,
	DrawerDescription,
	DrawerHeader,
	DrawerSection,
	DrawerTitle,
} from "../primitives/drawer"

export interface ConfirmDialogProps {
	/** A question, no terminal period ("Remove recipe?"). */
	title: string
	/** One line: what happens and whether it can be undone. Left out when the verb says it all. */
	description?: string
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
		// `alert`: the ✕ takes first focus, so Enter never confirms by accident.
		<Drawer alert open={open} onOpenChange={onOpenChange}>
			<DrawerContent size="narrow">
				<DrawerHeader>
					<DrawerTitle>{title}</DrawerTitle>
					{description ? <DrawerDescription>{description}</DrawerDescription> : null}
				</DrawerHeader>
				<DrawerSection>
					<DrawerClose
						render={<Button variant="row" className={destructive ? "text-error-ink" : undefined} />}
						onClick={onConfirm}
					>
						{confirmLabel}
						{destructive && <Icon name="delete" size="lg" />}
					</DrawerClose>
					{dismiss === "cancel" && (
						<DrawerClose render={<Button variant="row" />}>Cancel</DrawerClose>
					)}
				</DrawerSection>
			</DrawerContent>
		</Drawer>
	)
}
