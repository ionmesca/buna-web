// An icon-only button. Native: PressHighlight (glass chrome) and PressableScale (in-content).
// The accessible name is a required prop, so an unnamed icon button does not type-check.
// Class strings are joined, never merged: `cn` would drop a type role beside a text colour.
import { clsx } from "cn/lite"
import type { ComponentProps } from "react"
import { Icon, type IconName } from "../icons/Icon"

export type IconButtonRegister = "chrome" | "content"

export interface IconButtonProps extends Omit<ComponentProps<"button">, "aria-label" | "children"> {
	/** The button's name. Required: an icon alone says nothing to a screen reader. */
	"aria-label": string
	icon: IconName
	/** chrome: a wash in the button's own shape (glass bars, pills, circles). content: scale + dim. */
	register?: IconButtonRegister
	/** touch: 44 px (phone, chrome). desktop: 30 px (dense desktop rows and headers). */
	size?: "touch" | "desktop"
	shape?: "circle" | "chip"
	/** A toggle's state: the Fill glyph and `aria-pressed`. Leave undefined for a plain action. */
	active?: boolean
}

const BASE =
	"relative isolate inline-grid shrink-0 cursor-pointer place-items-center select-none disabled:cursor-default disabled:opacity-40"

// The wash lives on ::before so a container can inset it (TopBarPill sets --wash-inset: 4px).
const WASH =
	"before:absolute before:inset-[var(--wash-inset,0px)] before:-z-10 before:rounded-[inherit] before:transition-[background-color] before:duration-(--dur-press) before:ease-out"

const REGISTER: Record<IconButtonRegister, string> = {
	chrome: clsx(
		WASH,
		"text-label-secondary transition-[scale] duration-(--dur-snappy-press) ease-snappy",
		"enabled:hover:before:bg-fill-hover enabled:active:before:bg-chrome-press-wash enabled:active:scale-(--press-scale-chrome)",
		"aria-pressed:text-label-primary aria-pressed:before:bg-chrome-selected-wash",
	),
	content: clsx(
		WASH,
		"text-label-primary transition-[scale,opacity] duration-(--dur-press) ease-out",
		"enabled:hover:before:bg-fill-hover enabled:active:scale-(--press-scale) enabled:active:opacity-(--press-opacity)",
		"aria-pressed:before:bg-muted",
	),
}

const SIZE = { touch: "size-(--touch-target)", desktop: "size-(--icon-button)" } as const
const GLYPH = { touch: "lg", desktop: "sm" } as const
const SHAPE = { circle: "rounded-full", chip: "rounded-chip" } as const

export function IconButton({
	icon,
	register = "content",
	size = "touch",
	shape = "circle",
	active,
	className,
	type = "button",
	...rest
}: IconButtonProps) {
	return (
		<button
			type={type}
			aria-pressed={active}
			data-register={register}
			className={clsx(BASE, REGISTER[register], SIZE[size], SHAPE[shape], className)}
			{...rest}
		>
			<Icon name={icon} active={active} size={GLYPH[size]} />
		</button>
	)
}
