// Buna alert dialog: Base UI AlertDialog (no outside-click dismissal, `role="alertdialog"`), dressed
// like the dialog. Buna screens use the ConfirmDialog component on top of it; these parts are for
// the rare confirm that needs a custom body.
import { AlertDialog as AlertDialogPrimitive } from "@base-ui/react/alert-dialog"
import type * as React from "react"
import { cn, type WithClassName } from "../cn"
import { Icon } from "../icons/Icon"
import { HoldContext, useOverlayOpen } from "../presence"
import { Button, type ButtonProps } from "./button"
import {
	DIALOG_POPUP,
	deafWhileLeaving,
	SCRIM,
	SHEET_DESCRIPTION,
	SHEET_HEADER,
	SHEET_TITLE,
} from "./surfaces"

function AlertDialog(props: AlertDialogPrimitive.Root.Props) {
	const presence = useOverlayOpen(props)
	return (
		<HoldContext value={null}>
			<AlertDialogPrimitive.Root data-slot="alert-dialog" {...props} {...presence} />
		</HoldContext>
	)
}

function AlertDialogTrigger(props: AlertDialogPrimitive.Trigger.Props) {
	return <AlertDialogPrimitive.Trigger data-slot="alert-dialog-trigger" {...props} />
}

function AlertDialogPortal(props: AlertDialogPrimitive.Portal.Props) {
	return <AlertDialogPrimitive.Portal data-slot="alert-dialog-portal" {...props} />
}

function AlertDialogOverlay({
	className,
	...props
}: WithClassName<AlertDialogPrimitive.Backdrop.Props>) {
	return (
		<AlertDialogPrimitive.Backdrop
			data-slot="alert-dialog-overlay"
			className={cn(SCRIM, className)}
			{...props}
		/>
	)
}

function AlertDialogContent({
	className,
	...props
}: WithClassName<AlertDialogPrimitive.Popup.Props>) {
	return (
		<AlertDialogPortal>
			<AlertDialogOverlay />
			<AlertDialogPrimitive.Popup
				data-slot="alert-dialog-content"
				className={cn(DIALOG_POPUP, className)}
				onClickCapture={deafWhileLeaving}
				{...props}
			/>
		</AlertDialogPortal>
	)
}

function AlertDialogHeader({ className, ...props }: React.ComponentProps<"div">) {
	return <div data-slot="alert-dialog-header" className={cn(SHEET_HEADER, className)} {...props} />
}

function AlertDialogFooter({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="alert-dialog-footer"
			className={cn("flex flex-col gap-sm", className)}
			{...props}
		/>
	)
}

function AlertDialogTitle({
	className,
	...props
}: WithClassName<AlertDialogPrimitive.Title.Props>) {
	return (
		<AlertDialogPrimitive.Title
			data-slot="alert-dialog-title"
			className={cn(SHEET_TITLE, className)}
			{...props}
		/>
	)
}

function AlertDialogDescription({
	className,
	...props
}: WithClassName<AlertDialogPrimitive.Description.Props>) {
	return (
		<AlertDialogPrimitive.Description
			data-slot="alert-dialog-description"
			className={cn(SHEET_DESCRIPTION, className)}
			{...props}
		/>
	)
}

/** A button that closes the dialog after its own click (the confirm, or Cancel). */
function AlertDialogClose({
	variant = "ordinary",
	size = "md",
	className,
	...props
}: WithClassName<AlertDialogPrimitive.Close.Props> & Pick<ButtonProps, "variant" | "size">) {
	return (
		<AlertDialogPrimitive.Close
			data-slot="alert-dialog-close"
			render={<Button variant={variant} size={size} className={className} />}
			{...props}
		/>
	)
}

/** The corner ✕ of the one-button confirm (native "one button + ✕" drawer). */
function AlertDialogCloseButton({ label = "Close" }: { label?: string }) {
	return (
		<AlertDialogPrimitive.Close
			data-slot="alert-dialog-close-button"
			aria-label={label}
			render={
				<Button
					variant="chrome"
					size="icon"
					className="-mt-xs -mr-xs shrink-0 shadow-hairline text-label-secondary"
				/>
			}
		>
			<Icon name="close" size="md" />
		</AlertDialogPrimitive.Close>
	)
}

export {
	AlertDialog,
	AlertDialogClose,
	AlertDialogCloseButton,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogOverlay,
	AlertDialogPortal,
	AlertDialogTitle,
	AlertDialogTrigger,
}
