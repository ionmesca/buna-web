// Shared Buna recipes for the overlay primitives, so a popover, a menu and a sheet cannot drift.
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

/** The scrim behind a desktop dialog. */
export const SCRIM = [
	"fixed inset-0 z-50 bg-overlay-scrim transition-opacity duration-(--dur-dialog) ease-out",
	"data-starting-style:opacity-0 data-ending-style:opacity-0 data-ending-style:duration-(--dur-dialog-exit)",
].join(" ")

/** Header row of a sheet: title block leading, the ✕ trailing. */
export const SHEET_HEADER = "flex items-start justify-between gap-md"

/** Display title of a sheet (no terminal period in copy). */
export const SHEET_TITLE = "text-row-title text-label-primary text-pretty"

/** The one line under a sheet title. */
export const SHEET_DESCRIPTION = "text-subtitle text-label-secondary text-pretty"

/** Full-width row inside a menu: hover wash, keyboard/pointer highlight on muted, press dims it. */
export const MENU_ROW = [
	"relative flex min-h-(--touch-target) w-full cursor-default select-none items-center gap-sm",
	"rounded-chip px-md text-body text-label-primary outline-none pointer-fine:min-h-8",
	"transition-[background-color] duration-(--dur-hover) ease-out hover:bg-fill-hover",
	"data-highlighted:bg-muted data-highlighted:duration-0 active:opacity-(--row-press-opacity)",
	"data-disabled:pointer-events-none data-disabled:opacity-40",
].join(" ")
