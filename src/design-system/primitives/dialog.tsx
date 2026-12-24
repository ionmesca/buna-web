// Buna dialog: Base UI Dialog. A warm sheet on the phone's bottom edge, a centred card on desktop,
// over the scrim; the native drawer close (a card circle with a hairline) in the corner.
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"
import type * as React from "react"
import { cn, type WithClassName } from "../cn"
import { Icon } from "../icons/Icon"
import { HoldContext, useOverlayOpen } from "../presence"
import { Button } from "./button"
import {
	DIALOG_POPUP,
	deafWhileLeaving,
	SCRIM,
	SHEET_DESCRIPTION,
	SHEET_HEADER,
	SHEET_TITLE,
} from "./surfaces"

function Dialog(props: DialogPrimitive.Root.Props) {
	const presence = useOverlayOpen(props)
	return (
		<HoldContext value={null}>
			<DialogPrimitive.Root data-slot="dialog" {...props} {...presence} />
		</HoldContext>
	)
}

function DialogTrigger(props: DialogPrimitive.Trigger.Props) {
	return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />
}

function DialogPortal(props: DialogPrimitive.Portal.Props) {
	return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />
}

function DialogClose(props: DialogPrimitive.Close.Props) {
	return <DialogPrimitive.Close data-slot="dialog-close" {...props} />
}

function DialogOverlay({ className, ...props }: WithClassName<DialogPrimitive.Backdrop.Props>) {
	return (
		<DialogPrimitive.Backdrop
			data-slot="dialog-overlay"
			className={cn(SCRIM, className)}
			{...props}
		/>
	)
}

/** The sheet close ✕: a card circle with a hairline, label-secondary glyph, 44 px target. */
function DialogCloseButton({ label = "Close" }: { label?: string }) {
	return (
		<DialogPrimitive.Close
			data-slot="dialog-close"
			aria-label={label}
			render={
				<Button
					variant="chrome"
					size="icon"
					className="-mt-xs -mr-xs shadow-hairline text-label-secondary"
				/>
			}
		>
			<Icon name="close" size="md" />
		</DialogPrimitive.Close>
	)
}

function DialogContent({
	className,
	children,
	...props
}: WithClassName<DialogPrimitive.Popup.Props>) {
	return (
		<DialogPortal>
			<DialogOverlay />
			<DialogPrimitive.Popup
				data-slot="dialog-content"
				className={cn(DIALOG_POPUP, className)}
				onClickCapture={deafWhileLeaving}
				{...props}
			>
				{children}
			</DialogPrimitive.Popup>
		</DialogPortal>
	)
}

/** Title block leading; pass `close` to put the ✕ in the corner. */
function DialogHeader({
	className,
	children,
	close = true,
	...props
}: React.ComponentProps<"div"> & { close?: boolean }) {
	return (
		<div data-slot="dialog-header" className={cn(SHEET_HEADER, className)} {...props}>
			<div className={cn("flex min-w-0 flex-col gap-xs", close && "pt-sm")}>{children}</div>
			{close && <DialogCloseButton />}
		</div>
	)
}

function DialogFooter({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="dialog-footer"
			className={cn("flex flex-col-reverse gap-sm desktop:flex-row desktop:justify-end", className)}
			{...props}
		/>
	)
}

function DialogTitle({ className, ...props }: WithClassName<DialogPrimitive.Title.Props>) {
	return (
		<DialogPrimitive.Title
			data-slot="dialog-title"
			className={cn(SHEET_TITLE, className)}
			{...props}
		/>
	)
}

function DialogDescription({
	className,
	...props
}: WithClassName<DialogPrimitive.Description.Props>) {
	return (
		<DialogPrimitive.Description
			data-slot="dialog-description"
			className={cn(SHEET_DESCRIPTION, className)}
			{...props}
		/>
	)
}

export {
	Dialog,
	DialogClose,
	DialogCloseButton,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogOverlay,
	DialogPortal,
	DialogTitle,
	DialogTrigger,
}
