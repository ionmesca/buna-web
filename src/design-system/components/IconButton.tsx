// An icon-only button. Native: PressHighlight (glass chrome) and PressableScale (in-content).
// The accessible name is a required prop, so an unnamed icon button does not type-check. The same
// name shows to a resting pointer and to keyboard focus: `data-tip` marks the button for the one
// tooltip the app mounts (NameTips.tsx), so callers get it free and no button mounts its own.

import type { ComponentProps } from "react"
import { ariaKeys } from "@/lib/keys"
import { cn } from "../cn"
import { Icon, type IconName, type IconProps } from "../icons/Icon"

export type IconButtonRegister = "chrome" | "content" | "round"

export interface IconButtonProps extends Omit<ComponentProps<"button">, "aria-label" | "children"> {
	/** The button's name. Required: an icon alone says nothing to a screen reader. */
	"aria-label": string
	icon: IconName
	/** chrome: a wash in the button's own shape (glass bars, circles). content: scale + dim. round: a
	 *  circle that shows at rest, for the top of a phone's page. */
	register?: IconButtonRegister
	/** touch: 44 px (phone, chrome). desktop: 30 px (dense desktop rows and headers). adaptive: 44 px
	 *  under a finger, 30 px with a mouse. */
	size?: "touch" | "desktop" | "adaptive"
	shape?: "circle" | "chip"
	/** A toggle's state: the Fill glyph and `aria-pressed`. Leave undefined for a plain action. */
	active?: boolean
	/** The Fill glyph alone, for a button whose own name says it is on (Filters, 2 applied). */
	filled?: boolean
	/** The glyph's size, when the register's own is wrong for the place (a small ✕ in a card). */
	glyph?: IconProps["size"]
	/** The key that does the same ("mod+k"), shown after the name in the tooltip. */
	shortcut?: string
}

const BASE =
	"relative isolate inline-grid shrink-0 cursor-pointer place-items-center select-none disabled:cursor-default disabled:opacity-40"

const WASH =
	"before:absolute before:inset-0 before:-z-10 before:rounded-[inherit] before:transition-[background-color] before:duration-(--dur-press) before:ease-out"

/** The round button's face, for a link or a button with something else in it. */
export const ROUND = cn(
	WASH,
	"bg-muted text-label-primary transition-[scale] duration-(--dur-snappy-press) ease-snappy",
	"enabled:hover:before:bg-fill-hover active:before:bg-chrome-press-wash active:scale-(--press-scale-chrome)",
)

const REGISTER: Record<IconButtonRegister, string> = {
	chrome: cn(
		WASH,
		"text-label-secondary transition-[scale] duration-(--dur-snappy-press) ease-snappy",
		"enabled:hover:before:bg-fill-hover enabled:active:before:bg-chrome-press-wash enabled:active:scale-(--press-scale-chrome)",
		"aria-pressed:text-label-primary aria-pressed:before:bg-chrome-selected-wash data-open:before:bg-chrome-selected-wash",
	),
	content: cn(
		WASH,
		"text-label-primary transition-[scale,opacity] duration-(--dur-press) ease-out",
		"enabled:hover:before:bg-fill-hover enabled:active:scale-(--press-scale) enabled:active:opacity-(--press-opacity)",
		"aria-pressed:before:bg-muted data-open:before:bg-muted",
	),
	round: cn(ROUND, "aria-pressed:bg-label-primary aria-pressed:text-background"),
}

const SIZE = {
	touch: "size-(--touch-target)",
	desktop: "size-(--icon-button)",
	adaptive: "size-(--touch-target) pointer-fine:size-(--icon-button)",
} as const
const GLYPH = { touch: "lg", desktop: "sm", adaptive: "sm" } as const
const SHAPE = { circle: "rounded-full", chip: "rounded-chip" } as const

export function IconButton({
	icon,
	register = "content",
	size = "touch",
	shape = "circle",
	active,
	filled = active,
	glyph,
	shortcut,
	className,
	type = "button",
	...rest
}: IconButtonProps) {
	return (
		<button
			type={type}
			aria-pressed={active}
			aria-keyshortcuts={shortcut && ariaKeys(shortcut)}
			data-register={register}
			data-tip=""
			className={cn(BASE, REGISTER[register], SIZE[size], SHAPE[shape], className)}
			{...rest}
		>
			<Icon name={icon} active={filled} size={glyph ?? GLYPH[size]} />
		</button>
	)
}
