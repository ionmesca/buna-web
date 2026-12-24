// Buna sheet: one primitive whose shape follows the frame (ADR 0014), so every domain gets it.
// Phone (below 700 px): Base UI Drawer as the native bottom sheet (ActionDrawer / InputDrawer
// material): content-fitted, warm `background` sheet, title left and the card-circle ✕ right, swipe
// down to dismiss. Desktop: a centred dialog 12 dvh from the top, all corners rounded, its body
// scrolling inside (the prototype's dialog), or, for a small picker (`desktop="popover"`: Group by,
// Units, Filters), a popover anchored to its DrawerTrigger or to `anchor`. A desktop sheet never
// swipes. Motion: scout motion.md §4.3; under reduced motion each shape only fades.
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"
import { Drawer as DrawerPrimitive } from "@base-ui/react/drawer"
import { Popover as PopoverPrimitive } from "@base-ui/react/popover"
import type * as React from "react"
import {
	type ComponentType,
	createContext,
	type ReactNode,
	useContext,
	useMemo,
	useRef,
} from "react"
import { cn, type WithClassName } from "../cn"
import { useDesktopFrame } from "../frame"
import { Icon } from "../icons/Icon"
import { HoldContext, useOverlayOpen } from "../presence"
import { Button } from "./button"
import {
	deafWhileLeaving,
	FLOATING_SURFACE,
	POP_MOTION,
	SCRIM,
	SHEET_DESCRIPTION,
	SHEET_HEADER,
	SHEET_TITLE,
} from "./surfaces"

export type SheetShape = "drawer" | "dialog" | "popover"
type Anchor = PopoverPrimitive.Positioner.Props["anchor"]

interface SheetFrame {
	shape: SheetShape
	anchor?: Anchor
	align: "start" | "center" | "end"
}

const SheetContext = createContext<SheetFrame>({ shape: "drawer", align: "start" })

/** The shape the enclosing sheet took (a part that must differ by shape reads it). */
export function useSheetShape(): SheetShape {
	return useContext(SheetContext).shape
}

/** One Base UI part per shape; the three share their props for everything the sheet uses. */
function part<P>(shape: SheetShape, drawer: ComponentType<P>, dialog: unknown, popover: unknown) {
	if (shape === "dialog") return dialog as ComponentType<P>
	if (shape === "popover") return popover as ComponentType<P>
	return drawer
}

// The control a controlled popover sheet anchors to when the caller names none: the one pressed
// just before it opened (Safari does not focus a clicked button), else the focused element.
let lastPress: { element: Element; at: number } | null = null
if (typeof document !== "undefined")
	document.addEventListener(
		"pointerdown",
		(event) => {
			const target = event.target instanceof Element ? event.target : null
			const element = target?.closest("button, a, [role='button']") ?? target
			if (element) lastPress = { element, at: performance.now() }
		},
		true,
	)

function opener(): Element | null {
	if (lastPress && performance.now() - lastPress.at < 1000) return lastPress.element
	const focused = document.activeElement
	return focused && focused !== document.body ? focused : null
}

/** Remembers the opener at the render where a controlled sheet opens. */
function useOpener(open: boolean | undefined) {
	const element = useRef<Element | null>(null)
	const wasOpen = useRef(false)
	if (open && !wasOpen.current && typeof document !== "undefined") element.current = opener()
	wasOpen.current = Boolean(open)
	return element
}

export interface DrawerProps extends Omit<DrawerPrimitive.Root.Props, "swipeDirection"> {
	/** The desktop shape: a centred dialog (default), or a popover for a small picker. */
	desktop?: "dialog" | "popover"
	/** The popover's anchor when no DrawerTrigger opens it. Left out on a controlled sheet, it is the
	 *  control pressed to open it. */
	anchor?: Anchor
	/** Where the popover lines up with its anchor. */
	align?: SheetFrame["align"]
}

function Drawer({ desktop = "dialog", anchor, align = "start", ...given }: DrawerProps) {
	const shape: SheetShape = useDesktopFrame() ? desktop : "drawer"
	const props = { ...given, ...useOverlayOpen(given) }
	const pressed = useOpener(given.open)
	const controlled = given.open !== undefined
	const frame = useMemo(
		() => ({ shape, anchor: anchor ?? (controlled ? () => pressed.current : undefined), align }),
		[shape, anchor, align, controlled, pressed],
	)
	return (
		<SheetContext.Provider value={frame}>
			<HoldContext value={null}>
				{shape === "drawer" ? (
					<DrawerPrimitive.Root data-slot="drawer" swipeDirection="down" {...props} />
				) : shape === "dialog" ? (
					<DialogPrimitive.Root data-slot="drawer" {...(props as DialogPrimitive.Root.Props)} />
				) : (
					// A picker opened by the caller's own button has no Base UI trigger to hand Tab back to,
					// so it holds focus the way the phone sheet and the dialog do (Esc or a click outside
					// closes it; focus returns to the control that was focused).
					<PopoverPrimitive.Root
						data-slot="drawer"
						modal="trap-focus"
						{...(props as PopoverPrimitive.Root.Props)}
					/>
				)}
			</HoldContext>
		</SheetContext.Provider>
	)
}

function DrawerTrigger(props: DrawerPrimitive.Trigger.Props) {
	const Trigger = part(
		useSheetShape(),
		DrawerPrimitive.Trigger,
		DialogPrimitive.Trigger,
		PopoverPrimitive.Trigger,
	)
	return <Trigger data-slot="drawer-trigger" {...props} />
}

function DrawerPortal(props: DrawerPrimitive.Portal.Props) {
	const Portal = part(
		useSheetShape(),
		DrawerPrimitive.Portal,
		DialogPrimitive.Portal,
		PopoverPrimitive.Portal,
	)
	return <Portal data-slot="drawer-portal" {...props} />
}

function DrawerClose(props: DrawerPrimitive.Close.Props) {
	const Close = part(
		useSheetShape(),
		DrawerPrimitive.Close,
		DialogPrimitive.Close,
		PopoverPrimitive.Close,
	)
	return <Close data-slot="drawer-close" {...props} />
}

/** Backdrop: on the phone it fades with the sheet and thins as the sheet is swiped away; behind a
 *  desktop dialog it is the dialog scrim; a popover has none. */
function DrawerOverlay({ className, ...props }: WithClassName<DrawerPrimitive.Backdrop.Props>) {
	const shape = useSheetShape()
	if (shape === "popover") return null
	if (shape === "dialog")
		return (
			<DialogPrimitive.Backdrop
				data-slot="drawer-overlay"
				className={cn(SCRIM, className)}
				{...(props as DialogPrimitive.Backdrop.Props)}
			/>
		)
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
	// A leaving sheet takes no taps (`deafWhileLeaving` keeps the keyboard out too).
	"data-ending-style:pointer-events-none",
	// Reduced motion: a fade in place; the finger still moves the sheet (direct manipulation).
	"motion-reduce:data-starting-style:[transform:none] motion-reduce:data-starting-style:opacity-0",
	"motion-reduce:data-ending-style:[transform:translateY(var(--drawer-swipe-movement-y,0px))]",
	"motion-reduce:data-ending-style:opacity-0",
].join(" ")

/** Desktop dialog: the prototype's (560 wide, 12 dvh down, all corners rounded), scaling a touch
 *  from its top centre; under reduced motion it only fades. */
const DIALOG_SHEET = [
	"fixed top-[12dvh] left-1/2 z-50 flex w-[min(35rem,calc(100vw-var(--spacing-lg)*2))] -translate-x-1/2 flex-col",
	"max-h-[76dvh] rounded-panel bg-background text-label-primary outline-none",
	"shadow-[var(--shadow-hairline),var(--shadow-pop)] origin-top",
	"transition-[opacity,scale] duration-(--dur-dialog) ease-out",
	"data-starting-style:scale-(--pop-scale) data-starting-style:opacity-0",
	"data-ending-style:opacity-0 data-ending-style:duration-(--dur-dialog-exit)",
	"data-ending-style:pointer-events-none motion-reduce:data-starting-style:scale-100",
].join(" ")

const BODY = "flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain"

type ContentProps = WithClassName<DrawerPrimitive.Popup.Props>

/** Desktop: the centred dialog over the scrim. Like the phone sheet, it takes focus itself unless
 *  the caller names a field, so no ring lands on the ✕ at rest. */
function DialogSheet({ className, children, initialFocus, ...props }: ContentProps) {
	const popup = useRef<HTMLDivElement>(null)
	return (
		<DialogPrimitive.Portal>
			<DrawerOverlay />
			<DialogPrimitive.Popup
				ref={popup}
				initialFocus={initialFocus ?? popup}
				data-slot="drawer-content"
				data-shape="dialog"
				onClickCapture={deafWhileLeaving}
				className={cn(DIALOG_SHEET, className)}
				{...(props as DialogPrimitive.Popup.Props)}
			>
				<div data-slot="drawer-body" className={cn(BODY, "gap-lg p-lg")}>
					{children as ReactNode}
				</div>
			</DialogPrimitive.Popup>
		</DialogPrimitive.Portal>
	)
}

/** Desktop small picker: a popover dropping from its control. */
function PopoverSheet({ className, children, ...props }: ContentProps) {
	const { anchor, align } = useContext(SheetContext)
	return (
		<PopoverPrimitive.Portal>
			<PopoverPrimitive.Positioner
				anchor={anchor}
				align={align}
				side="bottom"
				sideOffset={6}
				collisionPadding={16}
				className="isolate z-50"
			>
				<PopoverPrimitive.Popup
					data-slot="drawer-content"
					data-shape="popover"
					onClickCapture={deafWhileLeaving}
					className={cn(
						FLOATING_SURFACE,
						POP_MOTION,
						"motion-reduce:data-starting-style:scale-100",
						"flex w-[22.5rem] max-w-(--available-width) max-h-(--available-height) flex-col rounded-panel bg-background",
						className,
					)}
					{...(props as PopoverPrimitive.Popup.Props)}
				>
					<div data-slot="drawer-body" className={cn(BODY, "gap-md p-md")}>
						{children as ReactNode}
					</div>
					{/* A held popover needs a way out for touch screen readers; keyboards use Esc. */}
					<PopoverPrimitive.Close tabIndex={-1} className="sr-only">
						Close
					</PopoverPrimitive.Close>
				</PopoverPrimitive.Popup>
			</PopoverPrimitive.Positioner>
		</PopoverPrimitive.Portal>
	)
}

/** Phone: the bottom sheet, swiped down to close. */
function BottomSheet({ className, children, ...props }: ContentProps) {
	return (
		<DrawerPortal>
			<DrawerOverlay />
			<DrawerPrimitive.Viewport
				data-slot="drawer-viewport"
				className="pointer-events-none fixed inset-0 z-50"
			>
				<DrawerPrimitive.Popup
					data-slot="drawer-content"
					data-shape="drawer"
					onClickCapture={deafWhileLeaving}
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
						className={cn(BODY, "gap-lg px-lg pt-lg")}
					>
						{children}
					</DrawerPrimitive.Content>
				</DrawerPrimitive.Popup>
			</DrawerPrimitive.Viewport>
		</DrawerPortal>
	)
}

function DrawerContent(props: ContentProps) {
	const shape = useSheetShape()
	if (shape === "dialog") return <DialogSheet {...props} />
	if (shape === "popover") return <PopoverSheet {...props} />
	return <BottomSheet {...props} />
}

/** Title leading, the ✕ trailing (native DrawerCloseButton). `close={false}` drops the ✕; a
 *  popover never shows one (Esc and a click outside close it, as a menu does). */
function DrawerHeader({
	className,
	children,
	close = true,
	...props
}: React.ComponentProps<"div"> & { close?: boolean }) {
	const shape = useSheetShape()
	const withClose = close && shape !== "popover"
	return (
		<div data-slot="drawer-header" className={cn(SHEET_HEADER, className)} {...props}>
			<div className={cn("flex min-w-0 flex-col gap-xs", withClose && "pt-sm")}>{children}</div>
			{withClose && (
				<DrawerClose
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
				</DrawerClose>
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

/** Phone: actions stacked, the first on top. Desktop: one row on the right, the first rightmost. */
function DrawerFooter({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="drawer-footer"
			className={cn(
				"flex flex-col gap-sm desktop:flex-row-reverse desktop:items-center desktop:justify-start",
				className,
			)}
			{...props}
		/>
	)
}

function DrawerTitle({ className, ...props }: WithClassName<DrawerPrimitive.Title.Props>) {
	const Title = part(
		useSheetShape(),
		DrawerPrimitive.Title,
		DialogPrimitive.Title,
		PopoverPrimitive.Title,
	)
	return <Title data-slot="drawer-title" className={cn(SHEET_TITLE, className)} {...props} />
}

function DrawerDescription({
	className,
	...props
}: WithClassName<DrawerPrimitive.Description.Props>) {
	const Description = part(
		useSheetShape(),
		DrawerPrimitive.Description,
		DialogPrimitive.Description,
		PopoverPrimitive.Description,
	)
	return (
		<Description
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
