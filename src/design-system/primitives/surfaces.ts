// Shared Buna recipes for the overlay primitives, so a popover, a menu and a dialog cannot drift.
// Motion follows scout motion.md §4.3: Base UI's data-starting-style / data-ending-style with the
// motion tokens, exits shorter than enters, distances from tokens (neutral under reduced motion).
import type { MouseEvent } from "react"

/** Card that floats over the page: popovers and menus. Hairline edge plus the pop shadow. */
export const FLOATING_SURFACE =
	"rounded-row bg-card text-label-primary shadow-[var(--shadow-hairline),var(--shadow-pop)] outline-none"

/** Popover, menu: opacity + scale from the trigger (`--transform-origin`); exit is opacity only.
 *  A shortcut-opened popup passes `data-instant` and appears at once. */
export const POP_MOTION = [
	"origin-(--transform-origin) transition-[opacity,scale] duration-(--dur-popover) ease-out",
	"data-starting-style:scale-(--pop-scale) data-starting-style:opacity-0",
	"data-ending-style:opacity-0 data-ending-style:duration-(--dur-popover-exit)",
	"data-instant:duration-0",
].join(" ")

/** For every sheet's popup, as `onClickCapture`: a leaving sheet answers nothing. Focus stays on the
 *  pressed button until the exit ends, so a second Enter would run its action again (the pointer is
 *  already kept out by `pointer-events: none`). */
export function deafWhileLeaving(event: MouseEvent<HTMLElement>) {
	if (!event.currentTarget.hasAttribute("data-ending-style")) return
	event.preventDefault()
	event.stopPropagation()
}

/** Dialog and alert-dialog backdrop. */
export const SCRIM = [
	"fixed inset-0 z-50 bg-overlay-scrim transition-opacity duration-(--dur-dialog) ease-out",
	"data-starting-style:opacity-0 data-ending-style:opacity-0 data-ending-style:duration-(--dur-dialog-exit)",
].join(" ")

/** Dialog popup. Phone: a warm sheet resting on the bottom edge (thumb reach, as native confirms
 *  rise from the bottom), rising `--rise-md`. Desktop (≥ 700 px): centred, scaling from the centre
 *  (the modal exemption to origin-aware scaling). Focus moves on the first frame either way. */
export const DIALOG_POPUP = [
	"fixed inset-x-sm bottom-[max(var(--spacing-sm),env(safe-area-inset-bottom))] z-50",
	"flex max-h-[calc(100dvh-var(--spacing-xxl)*2)] flex-col gap-lg overflow-y-auto",
	"rounded-panel bg-background px-lg pt-lg pb-xl text-label-primary outline-none",
	"shadow-[var(--shadow-hairline),var(--shadow-pop)]",
	"desktop:inset-x-auto desktop:bottom-auto desktop:top-1/2 desktop:left-1/2 desktop:w-full desktop:max-w-md",
	"desktop:-translate-x-1/2 desktop:-translate-y-1/2",
	"transition-[opacity,scale,translate] duration-(--dur-dialog) ease-out",
	"data-starting-style:translate-y-(--rise-md) data-starting-style:opacity-0",
	"data-ending-style:translate-y-(--rise-sm) data-ending-style:opacity-0 data-ending-style:duration-(--dur-dialog-exit)",
	"desktop:data-starting-style:-translate-y-1/2 desktop:data-starting-style:scale-(--pop-scale)",
	"desktop:data-ending-style:-translate-y-1/2 desktop:data-ending-style:scale-(--pop-scale)",
	"data-ending-style:pointer-events-none",
].join(" ")

/** Header row of a dialog or drawer: title block leading, the ✕ trailing. */
export const SHEET_HEADER = "flex items-start justify-between gap-md"

/** Display title of a sheet (no terminal period in copy). */
export const SHEET_TITLE = "text-row-title text-label-primary text-pretty"

/** The one line under a sheet title. */
export const SHEET_DESCRIPTION = "text-subtitle text-label-secondary text-pretty"

/** Full-width row inside a menu: hover wash, keyboard/pointer highlight on muted, instant press. */
export const MENU_ROW = [
	"relative flex min-h-(--touch-target) w-full cursor-default select-none items-center gap-sm",
	"rounded-chip px-md text-body text-label-primary outline-none pointer-fine:min-h-8",
	"transition-[background-color] duration-(--dur-hover) ease-out hover:bg-fill-hover",
	"data-highlighted:bg-muted data-highlighted:duration-0 active:bg-muted active:duration-0",
	"data-disabled:pointer-events-none data-disabled:opacity-40",
].join(" ")
