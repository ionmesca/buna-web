// The one Buna sheet: its shape follows the frame (ADR 0014), so every domain gets it. Dialog and
// ConfirmDialog are this sheet too.
// Phone (below 700 px): Base UI Drawer as the native bottom sheet (ActionDrawer / InputDrawer):
// flush, content-fitted, warm ground at 94 % over a blur, a grabber, title left and the card-circle
// ✕ right, swiped down to dismiss, held above the software keyboard. Desktop: a dialog 12 dvh from
// the top, 448 px wide for a question or short form (`size="narrow"`) or 560 for a list or search,
// or, for a small picker (`desktop="popover"`: Filters), a popover anchored to its
// DrawerTrigger or to `anchor`. A desktop sheet never swipes.
// One phone sheet that opens another waits until it is covered (hand-over.ts).
// A DrawerHeader given first and a DrawerFooter given last stay put; what is between them scrolls.
// Motion: scout motion.md §4.3; under reduced motion each shape only fades.
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"
import { Drawer as DrawerPrimitive } from "@base-ui/react/drawer"
import { Popover as PopoverPrimitive } from "@base-ui/react/popover"
import type * as React from "react"
import {
	Children,
	type ComponentType,
	createContext,
	isValidElement,
	type ReactNode,
	type RefObject,
	useContext,
	useId,
	useLayoutEffect,
	useMemo,
	useRef,
} from "react"
import { cn, type WithClassName } from "../cn"
import { useDesktopFrame } from "../frame"
import { Icon } from "../icons/Icon"
import { HoldContext, useOverlayOpen } from "../presence"
import { useFreshWhenHidden, useOwnOpen } from "../when-hidden"
import { Button } from "./button"
import { handOver } from "./hand-over"
import { useOpener } from "./opener"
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
	/** A question that must be answered: `role="alertdialog"`. */
	alert: boolean
}

const SheetContext = createContext<SheetFrame>({
	shape: "drawer",
	align: "start",
	alert: false,
})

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

/** The Escape that opened a sheet (a page's own Escape that asks "Discard changes?") is still on its
 *  way up to the document, where the open sheet listens: that same press must not close it. */
function useEarlierEscape(
	open: boolean | undefined,
	onOpenChange: DrawerPrimitive.Root.Props["onOpenChange"],
): DrawerPrimitive.Root.Props["onOpenChange"] {
	const openedAt = useRef(0)
	useLayoutEffect(() => {
		if (open) openedAt.current = performance.now()
	}, [open])
	return (next, details) => {
		if (!next && details.reason === "escape-key" && details.event.timeStamp < openedAt.current)
			details.cancel()
		else onOpenChange?.(next, details)
	}
}

export interface DrawerProps extends Omit<DrawerPrimitive.Root.Props, "swipeDirection"> {
	/** The desktop shape: a centred dialog (default), or a popover for a small picker. */
	desktop?: "dialog" | "popover"
	/** The popover's anchor when no DrawerTrigger opens it. Left out on a controlled sheet, it is the
	 *  control pressed to open it. */
	anchor?: Anchor
	/** Where the popover lines up with its anchor. */
	align?: SheetFrame["align"]
	/** A confirm: `role="alertdialog"`, first focus on the ✕, and on desktop a click outside does not
	 *  answer it. On the phone it leaves like every sheet (swipe, tap outside), which is a no. */
	alert?: boolean
}

function Drawer({
	desktop = "dialog",
	anchor,
	align = "start",
	alert = false,
	...given
}: DrawerProps) {
	const shape: SheetShape = useDesktopFrame() ? desktop : "drawer"
	const presence = useOverlayOpen(given)
	const own = useOwnOpen(given)
	const onOpenChange = useEarlierEscape(given.open, own.onOpenChange)
	const props = { ...given, open: own.open, ...presence, onOpenChange }
	const turn = useFreshWhenHidden(props.open)
	const pressed = useOpener(given.open)
	const controlled = given.open !== undefined
	const frame = useMemo(
		() => ({
			shape,
			anchor: anchor ?? (controlled ? () => pressed.current : undefined),
			align,
			alert,
		}),
		[shape, anchor, align, alert, controlled, pressed],
	)
	return (
		<SheetContext.Provider value={frame}>
			<HoldContext value={null}>
				{shape === "drawer" ? (
					<DrawerPrimitive.Root key={turn} data-slot="drawer" swipeDirection="down" {...props} />
				) : shape === "dialog" ? (
					<DialogPrimitive.Root
						key={turn}
						data-slot="drawer"
						disablePointerDismissal={alert}
						{...(props as DialogPrimitive.Root.Props)}
					/>
				) : (
					// A picker opened by the caller's own button has no Base UI trigger to hand Tab back to,
					// so it holds focus the way the phone sheet and the dialog do (Esc or a click outside
					// closes it; focus returns to the control that was focused).
					<PopoverPrimitive.Root
						key={turn}
						data-slot="drawer"
						modal="trap-focus"
						{...(props as PopoverPrimitive.Root.Props)}
					/>
				)}
			</HoldContext>
		</SheetContext.Provider>
	)
}

/** Ties a trigger to a phone sheet that is mounted apart from it, and later (AdaptiveMenu). */
const createDrawerHandle = DrawerPrimitive.createHandle
type DrawerHandle = ReturnType<typeof createDrawerHandle>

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
 *  desktop dialog it is the dialog scrim; a popover has none. A sheet over a sheet dims it too. */
function DrawerOverlay({ className, ...props }: WithClassName<DrawerPrimitive.Backdrop.Props>) {
	const shape = useSheetShape()
	if (shape === "popover") return null
	if (shape === "dialog")
		return (
			<DialogPrimitive.Backdrop
				data-slot="drawer-overlay"
				forceRender
				className={cn(SCRIM, className)}
				{...(props as DialogPrimitive.Backdrop.Props)}
			/>
		)
	return (
		<DrawerPrimitive.Backdrop
			data-slot="drawer-overlay"
			forceRender
			className={cn(
				"fixed inset-0 z-50 touch-none bg-overlay-scrim opacity-[calc(1-var(--drawer-swipe-progress,0))]",
				"transition-opacity duration-(--dur-sheet) ease-drawer",
				"data-starting-style:opacity-0 data-ending-style:opacity-0",
				"data-ending-style:duration-[calc(var(--dur-sheet-exit)*var(--drawer-swipe-strength,1))]",
				"data-swiping:duration-0",
				// The second tap of a double tap ends here, not on the page behind (Base UI lets it through).
				"data-ending-style:pointer-events-auto!",
				className,
			)}
			{...props}
		/>
	)
}

const PHONE_SHEET = [
	"pointer-events-auto fixed inset-x-0 bottom-0 mx-auto flex w-full max-w-xl flex-col",
	"max-h-[calc(100dvh-var(--spacing-xxl)*2)] rounded-t-panel material-sheet text-label-primary",
	"shadow-[var(--shadow-hairline),var(--shadow-pop)] outline-none",
	// The ground runs on behind the software keyboard; everything in the sheet stays above it.
	"pb-(--drawer-keyboard-inset,0px)",
	// Pulled up past its rest, the ground follows (no gap opens at the screen's edge).
	"after:pointer-events-none after:absolute after:inset-x-0 after:top-full after:h-xxl after:bg-background",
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

/** Desktop dialog: always 12 dvh down, all corners rounded, scaling a touch from its top centre;
 *  under reduced motion it only fades. */
const DIALOG_SHEET = [
	"fixed top-[12dvh] left-1/2 z-50 flex max-w-[calc(100vw-var(--spacing-lg)*2)] -translate-x-1/2 flex-col",
	"max-h-[76dvh] rounded-panel bg-background text-label-primary outline-none",
	"shadow-[var(--shadow-hairline),var(--shadow-pop)] origin-top",
	"transition-[opacity,scale] duration-(--dur-dialog) ease-out",
	"data-starting-style:scale-(--pop-scale) data-starting-style:opacity-0",
	"data-ending-style:opacity-0 data-ending-style:duration-(--dur-dialog-exit)",
	"data-ending-style:pointer-events-none motion-reduce:data-starting-style:scale-100",
].join(" ")

/** The two dialog widths: a question or a short form, and a list or a search. */
const DIALOG_WIDTH = { narrow: "w-[28rem]", wide: "w-[35rem]" } as const

const BODY = "flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain"

/** The sheet's one margin: 16, or what the caller sets on DrawerContent (`[--sheet-inset:…]`). */
const INSET = "px-[var(--sheet-inset,var(--spacing-lg))]"

/** The room under the last thing in a sheet: the home indicator's, unless the keyboard covers it. */
const FOOT =
	"pb-[max(var(--spacing-xl),calc(env(safe-area-inset-bottom)-var(--drawer-keyboard-inset,0px)))] desktop:pb-[var(--sheet-inset,var(--spacing-lg))]"

type PopupProps = WithClassName<DrawerPrimitive.Popup.Props>

export interface DrawerContentProps extends PopupProps {
	/** The desktop dialog's width: `narrow` (448) for a question or a short form, `wide` (560, the
	 *  default) for a list or a search. The phone sheet and the popover ignore it. */
	size?: keyof typeof DIALOG_WIDTH
}

const isPart = (node: ReactNode, type: unknown) => isValidElement(node) && node.type === type

/** Header and footer stay put; the body between them scrolls. With `focus`, the body can take the
 *  sheet's first focus, so the keys that scroll work at once. */
function SheetParts({
	children,
	focus,
}: {
	children: ReactNode
	focus?: RefObject<HTMLDivElement | null>
}) {
	const nodes = Children.toArray(children)
	const header = isPart(nodes[0], DrawerHeader) ? nodes.shift() : null
	const footer = isPart(nodes.at(-1), DrawerFooter) ? nodes.pop() : null
	const Body = part(useSheetShape(), DrawerPrimitive.Content, "div", "div")
	return (
		<>
			{header ? (
				<div className={cn("shrink-0 pt-xs pb-md desktop:pt-lg", INSET)}>{header}</div>
			) : null}
			<Body
				{...(focus ? { ref: focus, tabIndex: -1 } : {})}
				data-slot="drawer-body"
				className={cn(
					BODY,
					focus && "outline-none",
					"gap-lg pt-xs",
					INSET,
					!header && "desktop:rounded-t-panel desktop:pt-lg",
					// What scrolls to the dialog's edge follows its corners.
					footer ? "pb-xs" : `${FOOT} desktop:rounded-b-panel`,
				)}
			>
				{nodes}
			</Body>
			{footer ? <div className={cn("shrink-0 pt-md", INSET, FOOT)}>{footer}</div> : null}
		</>
	)
}

/** Desktop: the dialog over the scrim. Like the phone sheet, it takes focus itself unless the caller
 *  names a field, so no ring lands on the ✕ at rest: on its body, the part that scrolls. */
function DialogSheet({ className, children, initialFocus, size, ...props }: DrawerContentProps) {
	const body = useRef<HTMLDivElement>(null)
	return (
		<DialogPrimitive.Portal>
			<DrawerOverlay />
			<DialogPrimitive.Popup
				initialFocus={initialFocus ?? body}
				data-slot="drawer-content"
				data-shape="dialog"
				onClickCapture={deafWhileLeaving}
				className={cn(DIALOG_SHEET, DIALOG_WIDTH[size ?? "wide"], className)}
				{...(props as DialogPrimitive.Popup.Props)}
			>
				<SheetParts focus={body}>{children as ReactNode}</SheetParts>
			</DialogPrimitive.Popup>
		</DialogPrimitive.Portal>
	)
}

function PopoverParts({ children }: { children: ReactNode }) {
	const nodes = Children.toArray(children)
	const header = isPart(nodes[0], DrawerHeader) ? nodes.shift() : null
	return (
		<>
			{header ? <div className="shrink-0 px-md pt-md">{header}</div> : null}
			<div data-slot="drawer-body" className={cn(BODY, "gap-md rounded-b-panel p-md")}>
				{nodes}
			</div>
		</>
	)
}

/** Desktop small picker: a popover dropping from its control. */
function PopoverSheet({ className, children, size: _size, ...props }: DrawerContentProps) {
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
					<PopoverParts>{children as ReactNode}</PopoverParts>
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
function BottomSheet({ className, children, size: _size, ...props }: DrawerContentProps) {
	return (
		<DrawerPortal>
			<DrawerOverlay />
			<DrawerPrimitive.VirtualKeyboardProvider>
				<DrawerPrimitive.Viewport
					data-slot="drawer-viewport"
					className="pointer-events-none fixed inset-0 z-50"
				>
					<DrawerPrimitive.Popup
						ref={handOver}
						data-slot="drawer-content"
						data-shape="drawer"
						onClickCapture={deafWhileLeaving}
						className={cn(PHONE_SHEET, className)}
						{...props}
					>
						{/* The grabber (native presentationDragIndicator): says the sheet swipes away. */}
						<div aria-hidden className="flex h-md shrink-0 justify-center pt-[5px]">
							<div className="h-[5px] w-9 rounded-full bg-label-primary/20" />
						</div>
						<SheetParts>{children as ReactNode}</SheetParts>
					</DrawerPrimitive.Popup>
				</DrawerPrimitive.Viewport>
			</DrawerPrimitive.VirtualKeyboardProvider>
		</DrawerPortal>
	)
}

function DrawerContent(given: DrawerContentProps) {
	const { shape, alert } = useContext(SheetContext)
	const props: DrawerContentProps = alert
		? { role: "alertdialog", initialFocus: true, ...given }
		: given
	if (shape === "dialog") return <DialogSheet {...props} />
	if (shape === "popover") return <PopoverSheet {...props} />
	return <BottomSheet {...props} />
}

/** Title leading, the ✕ trailing (native DrawerCloseButton). `close={false}` drops the ✕; a
 *  popover never shows one (Esc and a click outside close it, as a menu does). `trailing` is a quiet
 *  verb beside the ✕ (a filter's Clear). */
function DrawerHeader({
	className,
	children,
	close = true,
	trailing,
	...props
}: React.ComponentProps<"div"> & { close?: boolean; trailing?: ReactNode }) {
	const shape = useSheetShape()
	const withClose = close && shape !== "popover"
	return (
		<div data-slot="drawer-header" className={cn(SHEET_HEADER, className)} {...props}>
			<div className={cn("flex min-w-0 flex-col gap-xs", withClose && "pt-sm")}>{children}</div>
			{trailing ? (
				<div
					className={cn(
						"ml-auto flex shrink-0 items-center",
						withClose && "-mt-xs min-h-(--touch-target)",
					)}
				>
					{trailing}
				</div>
			) : null}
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
				"card-surface flex flex-col overflow-hidden",
				"[&>*+*]:border-t-(length:--hairline) [&>*+*]:border-divider",
				className,
			)}
			{...props}
		/>
	)
}

/** A card block with its quiet label over it and its one note under it, both in line with the words in
 *  the rows (native DrawerSection's header and footer). */
function DrawerGroup({
	label,
	note,
	children,
}: {
	label?: string
	note?: ReactNode
	children: ReactNode
}) {
	const id = useId()
	return (
		<section aria-labelledby={label ? id : undefined} className="flex flex-col gap-sm">
			{label ? (
				<h3 id={id} className="px-lg text-group-label text-label-secondary">
					{label}
				</h3>
			) : null}
			<DrawerSection className="shrink-0">{children}</DrawerSection>
			{note ? <p className="px-lg pt-xs text-caption text-label-secondary">{note}</p> : null}
		</section>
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
	createDrawerHandle,
	Drawer,
	DrawerClose,
	DrawerContent,
	DrawerDescription,
	DrawerFooter,
	DrawerGroup,
	type DrawerHandle,
	DrawerHeader,
	DrawerOverlay,
	DrawerPortal,
	DrawerSection,
	DrawerTitle,
	DrawerTrigger,
}
