// Buna drawer: Base UI Drawer as the native bottom sheet (ActionDrawer / InputDrawer material):
// content-fitted, warm `background` sheet, title left and the card-circle ✕ right, swipe down to
// dismiss. Always a bottom sheet; side panels are a Dialog. Motion: scout motion.md §4.3.
import { Drawer as DrawerPrimitive } from "@base-ui/react/drawer"
import type * as React from "react"
import { cn, type WithClassName } from "../cn"
import { Icon } from "../icons/Icon"
import { Button } from "./button"
import { SHEET_DESCRIPTION, SHEET_HEADER, SHEET_TITLE } from "./surfaces"

function Drawer(props: Omit<DrawerPrimitive.Root.Props, "swipeDirection">) {
	return <DrawerPrimitive.Root data-slot="drawer" swipeDirection="down" {...props} />
}

function DrawerTrigger(props: DrawerPrimitive.Trigger.Props) {
	return <DrawerPrimitive.Trigger data-slot="drawer-trigger" {...props} />
}

function DrawerPortal(props: DrawerPrimitive.Portal.Props) {
	return <DrawerPrimitive.Portal data-slot="drawer-portal" {...props} />
}

function DrawerClose(props: DrawerPrimitive.Close.Props) {
	return <DrawerPrimitive.Close data-slot="drawer-close" {...props} />
}

/** Backdrop: fades with the sheet and thins as the sheet is swiped away. */
function DrawerOverlay({ className, ...props }: WithClassName<DrawerPrimitive.Backdrop.Props>) {
	return (
		<DrawerPrimitive.Backdrop
			data-slot="drawer-overlay"
			className={cn(
				"fixed inset-0 z-50 bg-overlay-scrim opacity-[calc(1-var(--drawer-swipe-progress,0))]",
				"transition-opacity duration-(--dur-sheet) ease-drawer",
				"data-starting-style:opacity-0 data-ending-style:opacity-0",
				"data-ending-style:duration-[calc(var(--dur-sheet-exit)*var(--drawer-swipe-strength,1))]",
				"data-swiping:duration-0",
				className,
			)}
			{...props}
		/>
	)
}

const SHEET_MOTION = [
	"[transform:translateY(var(--drawer-swipe-movement-y,0px))]",
	"transition-[transform,opacity] duration-(--dur-sheet) ease-drawer",
	"data-starting-style:[transform:translateY(100%)]",
	"data-ending-style:[transform:translateY(100%)]",
	// A released swipe finishes at the speed it was thrown.
	"data-ending-style:duration-[calc(var(--dur-sheet-exit)*var(--drawer-swipe-strength,1))]",
	"data-swiping:duration-0 data-swiping:select-none",
	// Reduced motion: a fade in place; the finger still moves the sheet (direct manipulation).
	"motion-reduce:data-starting-style:[transform:none] motion-reduce:data-starting-style:opacity-0",
	"motion-reduce:data-ending-style:[transform:translateY(var(--drawer-swipe-movement-y,0px))]",
	"motion-reduce:data-ending-style:opacity-0",
].join(" ")

function DrawerContent({
	className,
	children,
	...props
}: WithClassName<DrawerPrimitive.Popup.Props>) {
	return (
		<DrawerPortal>
			<DrawerOverlay />
			<DrawerPrimitive.Viewport
				data-slot="drawer-viewport"
				className="pointer-events-none fixed inset-0 z-50"
			>
				<DrawerPrimitive.Popup
					data-slot="drawer-content"
					className={cn(
						"pointer-events-auto fixed inset-x-0 bottom-0 mx-auto flex w-full max-w-xl flex-col",
						"max-h-[calc(100dvh-var(--spacing-xxl)*2)] rounded-t-panel bg-background text-label-primary",
						"shadow-[var(--shadow-hairline),var(--shadow-pop)] outline-none",
						"pb-[max(var(--spacing-xl),env(safe-area-inset-bottom))]",
						SHEET_MOTION,
						className,
					)}
					{...props}
				>
					<DrawerPrimitive.Content
						data-slot="drawer-body"
						className="flex min-h-0 flex-1 flex-col gap-lg overflow-y-auto overscroll-contain px-lg pt-lg"
					>
						{children}
					</DrawerPrimitive.Content>
				</DrawerPrimitive.Popup>
			</DrawerPrimitive.Viewport>
		</DrawerPortal>
	)
}

/** Title leading, the ✕ trailing (native DrawerCloseButton). `close={false}` drops the ✕. */
function DrawerHeader({
	className,
	children,
	close = true,
	...props
}: React.ComponentProps<"div"> & { close?: boolean }) {
	return (
		<div data-slot="drawer-header" className={cn(SHEET_HEADER, className)} {...props}>
			<div className={cn("flex min-w-0 flex-col gap-xs", close && "pt-sm")}>{children}</div>
			{close && (
				<DrawerPrimitive.Close
					aria-label="Close"
					render={
						<Button
							variant="chrome"
							size="icon"
							className="-mt-xs -mr-xs shrink-0 shadow-hairline text-label-secondary"
						/>
					}
				>
					<Icon name="close" size="md" />
				</DrawerPrimitive.Close>
			)}
		</div>
	)
}

/** A warm card block of hairline-divided rows (the native `cardSurface` section). */
function DrawerSection({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="drawer-section"
			className={cn(
				"flex flex-col overflow-hidden rounded-card bg-card shadow-hairline",
				"[&>*+*]:border-t-(length:--hairline) [&>*+*]:border-divider",
				className,
			)}
			{...props}
		/>
	)
}

function DrawerFooter({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div data-slot="drawer-footer" className={cn("flex flex-col gap-sm", className)} {...props} />
	)
}

function DrawerTitle({ className, ...props }: WithClassName<DrawerPrimitive.Title.Props>) {
	return (
		<DrawerPrimitive.Title
			data-slot="drawer-title"
			className={cn(SHEET_TITLE, className)}
			{...props}
		/>
	)
}

function DrawerDescription({
	className,
	...props
}: WithClassName<DrawerPrimitive.Description.Props>) {
	return (
		<DrawerPrimitive.Description
			data-slot="drawer-description"
			className={cn(SHEET_DESCRIPTION, className)}
			{...props}
		/>
	)
}

export {
	Drawer,
	DrawerClose,
	DrawerContent,
	DrawerDescription,
	DrawerFooter,
	DrawerHeader,
	DrawerOverlay,
	DrawerPortal,
	DrawerSection,
	DrawerTitle,
	DrawerTrigger,
}
