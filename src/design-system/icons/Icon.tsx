// The one icon API (owner ruling: Phosphor Regular, Fill when active). Native names, native glyphs,
// native optical scale. The box is about 1.3 × the paired text size, so by default it follows the
// font size it sits in (`1.3em`); pass a size token for chrome and heroes.
import type { CSSProperties } from "react"
import { cn } from "../cn"
import { ICONS, type IconArt, type IconName } from "./catalogue.gen"

export type { IconName }

export const ICON_SIZE = {
	xs: "var(--icon-xs)",
	sm: "var(--icon-sm)",
	md: "var(--icon-md)",
	lg: "var(--icon-lg)",
	chrome: "var(--icon-chrome)",
	hero: "var(--icon-hero)",
	text: "1.3em",
} as const

export interface IconProps {
	name: IconName
	/** Selected or active state: the Fill glyph when the icon has one, else Regular. */
	active?: boolean
	size?: keyof typeof ICON_SIZE
	/** Accessible name. Omit for decorative icons beside a visible label (they are hidden). */
	label?: string
	className?: string
}

/** viewBox that applies the manifest's optical scale inside the box (never a CSS transform). */
function viewBox(scale = 1): string {
	const side = 256 / scale
	const origin = (256 - side) / 2
	return `${origin} ${origin} ${side} ${side}`
}

export function Icon({ name, active = false, size = "text", label, className }: IconProps) {
	const art: IconArt = ICONS[name]
	const paths = active && art.fill ? art.fill : art.regular
	const box = ICON_SIZE[size]
	const style: CSSProperties = { width: box, height: box }
	return (
		<svg
			viewBox={viewBox(art.scale)}
			fill="currentColor"
			className={cn("inline-block shrink-0", className)}
			style={style}
			data-icon={name}
			data-active={active && art.fill ? "" : undefined}
			role={label ? "img" : undefined}
			aria-label={label}
			aria-hidden={label ? undefined : true}
			focusable="false"
		>
			{paths.map((d) => (
				<path key={d} d={d} />
			))}
		</svg>
	)
}

/** The manifest's accessible fallback name for an icon (icon-only buttons still set aria-label). */
export function iconLabel(name: IconName): string {
	return ICONS[name].label
}
