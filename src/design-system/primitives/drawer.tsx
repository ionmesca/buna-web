// The one Buna sheet: its shape follows the frame (ADR 0014), so every domain gets it. Dialog and
// ConfirmDialog are this sheet too. Once up it keeps the shape it came in, also when the phone is turned.
// Phone (below 700 px): UI SDK Drawer as the native bottom sheet (ActionDrawer / InputDrawer):
// flush, content-fitted, warm ground at 94 % over a blur, a grabber, title left and the card-circle
// ✕ right, swiped down to dismiss, held above the software keyboard. UI SDK moves it (on touch it is
// the browser's own scrolling, so the finger never waits for script) and fades its backdrop with it;
// here it only gets its face. Desktop: a dialog 12 dvh from
// the top, 448 px wide for a question or short form (`size="narrow"`) or 560 for a list or search,
// or, for a small picker (`desktop="popover"`: Filters), a popover anchored to its
// DrawerTrigger or to `anchor`. A desktop sheet never swipes.
// A DrawerHeader given first and a DrawerFooter given last stay put; what is between them scrolls.
// Motion: scout motion.md §4.3; under reduced motion each shape only fades.
import {
	DialogBackdrop,
	DialogClose,
	DialogContent,
	DialogDescription,
	Dialog as DialogRoot,
	DialogTitle,
	DialogTrigger,
} from "@ui-sdk/react/dialog"
import {
	DrawerBackdrop as SheetBackdrop,
	DrawerClose as SheetClose,
	DrawerContent as SheetContent,
	DrawerDescription as SheetDescription,
	Drawer as SheetRoot,
	DrawerTitle as SheetTitle,
	DrawerTrigger as SheetTrigger,
} from "@ui-sdk/react/drawer"
import {
	PopoverClose,
	PopoverContent,
	PopoverDescription,
	Popover as PopoverRoot,
	PopoverTitle,
	PopoverTrigger,
} from "@ui-sdk/react/popover"
import type * as React from "react"
import {
	Children,
	type ComponentProps,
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
	useState,
} from "react"
import { createPortal } from "react-dom"
import { cn, type WithClassName } from "../cn"
import { useDesktopFrame } from "../frame"
import { Icon } from "../icons/Icon"
import { HoldContext, useOverlayOpen } from "../presence"
import { useFreshWhenHidden, useOwnOpen } from "../when-hidden"
import { Button } from "./button"
import { useOpener } from "./opener"
import { overPage } from "./over-page"
import { usePageAway } from "./page-away"
import { useKeyboardInPlace } from "./sheet-keyboard"
import {
	FLOATING_SURFACE,
	POP_MOTION,
	SCRIM,
	SHEET_DESCRIPTION,
	SHEET_HEADER,
	SHEET_TITLE,
} from "./surfaces"

export type SheetShape = "drawer" | "dialog" | "popover"
type Anchor = ComponentProps<typeof PopoverContent>["anchor"]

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

/** One UI SDK part per shape; the three share their props for everything the sheet uses. */
function part<P>(shape: SheetShape, drawer: ComponentType<P>, dialog: unknown, popover: unknown) {
	if (shape === "dialog") return dialog as ComponentType<P>
	if (shape === "popover") return popover as ComponentType<P>
	return drawer
}

/** The Escape that opened a sheet (a page's own Escape that asks "Discard changes?") is still on its
 *  way up to the document, where the open sheet listens: that same press must not close it. */
function useEarlierEscape(
	open: boolean | undefined,
	onOpenChange: DrawerProps["onOpenChange"],
): DrawerProps["onOpenChange"] {
	const openedAt = useRef(0)
	useLayoutEffect(() => {
		if (open) openedAt.current = performance.now()
	}, [open])
	return (next, details) => {
		const pressedAt = details.event?.timeStamp ?? Number.POSITIVE_INFINITY
		if (!next && details.reason === "escape-key" && pressedAt < openedAt.current) details.cancel()
		else onOpenChange?.(next, details)
	}
}

/** The phone sheet's spring, by iOS's measure (`response`, in seconds; no bounce). UI SDK's own is the
 *  system's 0.34, which on a tap felt slow to leave. */
const SHEET_SPRING = { response: 0.24 }

/** A leaving sheet and its backdrop take no more taps (UI SDK makes them inert), so the second tap of a
 *  double tap would land on the page behind. Until they are gone, something under them catches it. */
function useShield(open: boolean | undefined) {
	const [there, setThere] = useState(open)
	if (open && !there) setThere(true)
	const now = useRef(open)
	useLayoutEffect(() => {
		now.current = open
	})
	// A sheet that went with its hidden screen (when-hidden.ts) never says that it has left.
	useLayoutEffect(() => setThere(now.current), [])
	return {
		there,
		up: there && !open,
		settled: (nowOpen: boolean) => {
			if (!nowOpen) setThere(false)
		},
	}
}

/** Another shape is another sheet, and one that is up would lose what was typed in it, its place and the
 *  keyboard to it. So until it has left, a sheet keeps the shape it came in. */
function useShapeKept(fits: SheetShape, there: boolean | undefined): SheetShape {
	const [shape, setShape] = useState(fits)
	if (there || shape === fits) return shape
	setShape(fits)
	return fits
}

export interface DrawerProps extends Omit<ComponentProps<typeof SheetRoot>, "side"> {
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
	const fits: SheetShape = useDesktopFrame() ? desktop : "drawer"
	const presence = useOverlayOpen(given)
	const own = useOwnOpen(given)
	const open = presence.open ?? own.open
	const shield = useShield(open)
	const shape = useShapeKept(fits, shield.there)
	const props = {
		container: overPage(),
		// Focus stays inside, and the page behind is put away without a restyle (page-away.ts). A popover
		// leaves the page in use (the list behind Filters follows each choice), but a picker opened by the
		// caller's own button has no trigger to hand Tab back to, so it holds focus as the others do.
		modal: "trap-focus" as const,
		...given,
		open,
		onOpenChange: useEarlierEscape(given.open, own.onOpenChange),
		onOpenChangeComplete: (open: boolean) => {
			shield.settled(open)
			presence.onOpenChangeComplete?.(open)
		},
	}
	usePageAway(shape !== "popover" && open === true)
	const turn = useFreshWhenHidden(open)
	const pressed = useOpener(given.open)
	const hung = given.open === undefined ? undefined : pressed.current
	const frame = useMemo(
		() => ({
			shape,
			anchor: anchor ?? hung,
			align,
			alert,
		}),
		[shape, anchor, hung, align, alert],
	)
	return (
		<SheetContext.Provider value={frame}>
			<HoldContext value={null}>
				{shape === "drawer" ? (
					<SheetRoot key={turn} physics={SHEET_SPRING} {...props} />
				) : shape === "dialog" ? (
					<DialogRoot
						key={turn}
						closeOnOutsidePress={!alert}
						{...(props as ComponentProps<typeof DialogRoot>)}
					/>
				) : (
					// Esc or a click outside closes it; focus returns to the control that was focused.
					<PopoverRoot key={turn} {...(props as ComponentProps<typeof PopoverRoot>)} />
				)}
			</HoldContext>
			{shield.up && shape !== "popover"
				? createPortal(
						<div data-slot="drawer-shield" className="fixed inset-0 z-50" />,
						document.body,
					)
				: null}
		</SheetContext.Provider>
	)
}

type Part<T extends React.ElementType> = WithClassName<ComponentProps<T>>

function DrawerTrigger(props: ComponentProps<typeof SheetTrigger>) {
	const Trigger = part(useSheetShape(), SheetTrigger, DialogTrigger, PopoverTrigger)
	return <Trigger {...props} />
}

function DrawerClose(props: ComponentProps<typeof SheetClose>) {
	const Close = part(useSheetShape(), SheetClose, DialogClose, PopoverClose)
	return <Close {...props} />
}

const PHONE_SHEET = [
	"mx-auto flex w-full max-w-xl flex-col",
	// UI SDK says how much room is left above the software keyboard.
	"max-h-[calc(var(--available-height,100dvh)-var(--spacing-xxl)*2)] rounded-t-panel material-sheet text-label-primary",
	// The last one is ground: it runs on below the sheet, so no page shows around the software keyboard's
	// round corners, nor at the screen's edge when the sheet is pulled up past its rest.
	"shadow-[var(--shadow-hairline),var(--shadow-pop),0_7.5rem_0_0_var(--color-background)] outline-none",
	"data-dragging:select-none",
].join(" ")

/** A menu's sheet floats: a card with the page's edge showing around it. Its box still runs to the
 *  screen's edge, so it is dragged and leaves like the others; a tap on that edge is one beside it, and closes it. */
const FLOATING_SHEET = [
	"mx-auto flex w-full max-w-xl flex-col p-sm text-label-primary outline-none",
	"max-h-[calc(var(--available-height,100dvh)-var(--spacing-xxl)*2)] data-dragging:select-none",
].join(" ")
const FLOATING_CARD =
	"relative flex min-h-0 flex-col overflow-clip rounded-panel bg-card shadow-[var(--shadow-hairline),var(--shadow-pop)]"

/** Desktop dialog: always 12 dvh down, all corners rounded, scaling a touch from its top centre;
 *  under reduced motion it only fades. */
const DIALOG_SHEET = [
	"fixed top-[12dvh] right-auto bottom-auto left-1/2 flex max-w-[calc(100vw-var(--spacing-lg)*2)] -translate-x-1/2 flex-col",
	"max-h-[76dvh] overflow-visible rounded-panel bg-background text-label-primary outline-none",
	"shadow-[var(--shadow-hairline),var(--shadow-pop)] origin-top",
	"transition-[opacity,scale] duration-(--dur-dialog) ease-out",
	"data-starting-style:scale-(--pop-scale) data-starting-style:opacity-0",
	"data-ending-style:opacity-0 data-ending-style:duration-(--dur-dialog-exit)",
	"motion-reduce:data-starting-style:scale-100",
].join(" ")

/** The two dialog widths: a question or a short form, and a list or a search. */
const DIALOG_WIDTH = { narrow: "w-[28rem]", wide: "w-[35rem]" } as const

const BODY = "flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain"

/** The sheet's one margin: 16, or what the caller sets on DrawerContent (`[--sheet-inset:…]`). */
const INSET = "px-[var(--sheet-inset,var(--spacing-lg))]"

/** A popover's own is 12. */
const POPOVER_INSET = "px-[var(--sheet-inset,var(--spacing-md))]"

/** The room under the last thing in a sheet: the home indicator's, unless the keyboard covers it. */
const FOOT = {
	drawer: "pb-[max(var(--spacing-xl),calc(env(safe-area-inset-bottom)-var(--keyboard-inset,0px)))]",
	dialog: "pb-[var(--sheet-inset,var(--spacing-lg))]",
} as const

/** Where a sheet's focus goes as it opens: a ref, or what UI SDK takes. */
type SheetFocus =
	| RefObject<HTMLElement | null>
	| Exclude<Part<typeof SheetContent>["initialFocus"], undefined>

export interface DrawerContentProps
	extends Omit<Part<typeof SheetContent>, "children" | "initialFocus"> {
	children?: ReactNode
	/** Left out, the sheet itself: no ring lands on the ✕ at rest. */
	initialFocus?: SheetFocus

	/** The desktop dialog's width: `narrow` (448) for a question or a short form, `wide` (560, the
	 *  default) for a list or a search. The phone sheet and the popover ignore it. */
	size?: keyof typeof DIALOG_WIDTH
	/** On the phone a card that floats over the page (a menu); nothing to type in it. */
	floating?: boolean
}

const focusOf = (focus: SheetFocus) =>
	typeof focus === "object" && "current" in focus ? () => focus.current : focus

const isPart = (node: ReactNode, type: unknown) => isValidElement(node) && node.type === type

const pictured = (header: ReactNode) =>
	isValidElement<{ picture?: ReactNode }>(header) && Boolean(header.props.picture)

/** Header and footer stay put; the body between them scrolls. With `focus`, the body can take the
 *  sheet's first focus, so the keys that scroll work at once. The room at its edges goes by the
 *  sheet's shape, not the window: a dialog has no grabber over its title, also on a phone turned under it. */
function SheetParts({
	children,
	focus,
}: {
	children: ReactNode
	focus?: RefObject<HTMLDivElement | null>
}) {
	const dialog = useSheetShape() === "dialog"
	const foot = dialog ? FOOT.dialog : FOOT.drawer
	const nodes = Children.toArray(children)
	const header = isPart(nodes[0], DrawerHeader) ? nodes.shift() : null
	const footer = isPart(nodes.at(-1), DrawerFooter) ? nodes.pop() : null
	return (
		<>
			{header ? (
				<div
					className={cn("shrink-0 pb-md", !pictured(header) && (dialog ? "pt-lg" : "pt-xs"), INSET)}
				>
					{header}
				</div>
			) : null}
			<div
				{...(focus ? { ref: focus, tabIndex: -1 } : {})}
				data-slot="drawer-body"
				className={cn(
					BODY,
					focus && "outline-none",
					"gap-lg pt-xs",
					INSET,
					// What scrolls to the dialog's edge follows its corners.
					dialog && !header && "rounded-t-panel pt-lg",
					dialog && !footer && "rounded-b-panel",
					footer ? "pb-xs" : foot,
				)}
			>
				{nodes}
			</div>
			{footer ? <div className={cn("shrink-0 pt-md", INSET, foot)}>{footer}</div> : null}
		</>
	)
}

/** Desktop: the dialog over the scrim. Like the phone sheet, it takes focus itself unless the caller
 *  names a field, so no ring lands on the ✕ at rest: on its body, the part that scrolls. */
function DialogSheet({
	className,
	children,
	initialFocus,
	size,
	floating: _phone,
	...props
}: DrawerContentProps) {
	const body = useRef<HTMLDivElement>(null)
	return (
		<>
			<DialogBackdrop className={SCRIM} />
			<DialogContent
				initialFocus={focusOf(initialFocus ?? body)}
				data-shape="dialog"
				data-over=""
				className={cn(DIALOG_SHEET, DIALOG_WIDTH[size ?? "wide"], className)}
				{...(props as ComponentProps<typeof DialogContent>)}
			>
				<SheetParts focus={body}>{children}</SheetParts>
			</DialogContent>
		</>
	)
}

function PopoverParts({ children }: { children: ReactNode }) {
	const nodes = Children.toArray(children)
	const header = isPart(nodes[0], DrawerHeader) ? nodes.shift() : null
	return (
		<>
			{header ? <div className={cn("shrink-0 pt-md", POPOVER_INSET)}>{header}</div> : null}
			<div
				data-slot="drawer-body"
				className={cn(
					BODY,
					"gap-md rounded-b-panel pt-md pb-[var(--sheet-inset,var(--spacing-md))]",
					POPOVER_INSET,
				)}
			>
				{nodes}
			</div>
		</>
	)
}

/** Desktop small picker: a popover dropping from its control. */
function PopoverSheet({
	className,
	children,
	initialFocus = "auto",
	size: _size,
	floating: _phone,
	...props
}: DrawerContentProps) {
	const { anchor, align } = useContext(SheetContext)
	return (
		<PopoverContent
			anchor={anchor}
			align={align}
			side="bottom"
			sideOffset={6}
			collisionPadding={16}
			initialFocus={focusOf(initialFocus)}
			data-shape="popover"
			className={cn(
				FLOATING_SURFACE,
				POP_MOTION,
				"motion-reduce:data-starting-style:scale-100",
				"flex w-[22.5rem] max-w-(--available-width) max-h-(--available-height) flex-col rounded-panel bg-background",
				className,
			)}
			{...(props as ComponentProps<typeof PopoverContent>)}
		>
			<PopoverParts>{children}</PopoverParts>
			{/* A held popover needs a way out for touch screen readers; keyboards use Esc. */}
			<PopoverClose tabIndex={-1} className="sr-only">
				Close
			</PopoverClose>
		</PopoverContent>
	)
}

/** Phone: the bottom sheet, swiped down to close. */
function BottomSheet({
	className,
	children,
	initialFocus = "content",
	size: _size,
	floating = false,
	...props
}: DrawerContentProps) {
	const sheet = useRef<HTMLDivElement>(null)
	useKeyboardInPlace(sheet)
	const parts = (
		<>
			{/* The grabber (native presentationDragIndicator): says the sheet swipes away. */}
			<div aria-hidden className="flex h-md shrink-0 justify-center pt-[5px]">
				<div className="h-[5px] w-9 rounded-full bg-label-primary/20" />
			</div>
			<SheetParts>{children}</SheetParts>
		</>
	)
	return (
		<>
			<SheetBackdrop className="fixed inset-0 touch-none bg-overlay-scrim" />
			<SheetContent
				ref={sheet}
				initialFocus={focusOf(initialFocus)}
				data-shape="drawer"
				data-over=""
				className={cn(floating ? FLOATING_SHEET : PHONE_SHEET, className)}
				{...props}
			>
				{floating ? (
					<>
						<SheetClose tabIndex={-1} aria-hidden="true" className="absolute inset-0" />
						<div className={FLOATING_CARD}>{parts}</div>
					</>
				) : (
					parts
				)}
			</SheetContent>
		</>
	)
}

/** UI SDK owns the role of its sheets, so a question names its own on the element itself. */
const asQuestion = (props: ComponentProps<"div">) => <div {...props} role="alertdialog" />

function DrawerContent(given: DrawerContentProps) {
	const { shape, alert } = useContext(SheetContext)
	const props: DrawerContentProps = alert
		? { render: asQuestion, initialFocus: "auto", ...given }
		: given
	if (shape === "dialog") return <DialogSheet {...props} />
	if (shape === "popover") return <PopoverSheet {...props} />
	return <BottomSheet {...props} />
}

/** Title leading, the ✕ trailing (native DrawerCloseButton). `close={false}` drops the ✕; a
 *  popover never shows one (Esc and a click outside close it, as a menu does). `trailing` is a quiet
 *  verb beside the ✕ (a filter's Clear). `picture` lies across the sheet's top, from edge to edge, with
 *  the ✕ on it and the title under it; it covers the grabber, may stand out over the sheet's edge, and
 *  rounds its own corners. */
function DrawerHeader({
	className,
	children,
	close = true,
	trailing,
	picture,
	...props
}: React.ComponentProps<"div"> & {
	close?: boolean
	trailing?: ReactNode
	picture?: ReactNode
}) {
	const shape = useSheetShape()
	const withClose = close && shape !== "popover"
	return (
		<div
			data-slot="drawer-header"
			className={cn(picture ? "relative flex flex-col gap-lg" : SHEET_HEADER, className)}
			{...props}
		>
			{picture ? (
				// Up under the grabber, which stands in its own room on the phone.
				<div
					className={cn(
						"mx-[calc(var(--sheet-inset,var(--spacing-lg))*-1)]",
						shape === "drawer" && "-mt-md",
					)}
				>
					{picture}
				</div>
			) : null}
			<div className={cn("flex min-w-0 flex-col gap-xs", withClose && !picture && "pt-sm")}>
				{children}
			</div>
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
							className={cn(
								"shrink-0 shadow-hairline text-label-secondary",
								picture ? "absolute -right-xs" : "-mt-xs -mr-xs",
								picture && (shape === "dialog" ? "top-md" : "top-0"),
							)}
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

function DrawerTitle({ className, ...props }: Part<typeof SheetTitle>) {
	const Title = part(useSheetShape(), SheetTitle, DialogTitle, PopoverTitle)
	return <Title className={cn(SHEET_TITLE, className)} {...props} />
}

function DrawerDescription({ className, ...props }: Part<typeof SheetDescription>) {
	const Description = part(useSheetShape(), SheetDescription, DialogDescription, PopoverDescription)
	return <Description className={cn(SHEET_DESCRIPTION, className)} {...props} />
}

export {
	Drawer,
	DrawerClose,
	DrawerContent,
	DrawerDescription,
	DrawerFooter,
	DrawerGroup,
	DrawerHeader,
	DrawerSection,
	DrawerTitle,
	DrawerTrigger,
}
