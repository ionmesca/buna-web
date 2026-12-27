// The logo in its three shapes: the b, the b on its square (the app icon's face), and the written
// name. Never the b beside the name: it reads as two b's. The shapes and the clear space come from
// art/buna-mark.art.ts; docs/design-system/brand.md has the rules.
import { BUNA_B, BUNA_ICON, BUNA_NAME } from "../art/buna-mark.art"
import { cn } from "../cn"

interface MarkProps {
	/** Accessible name. Omit when words beside it carry the meaning. */
	label?: string
	className?: string
}

/** The bare b, sized by the caller (its height) and coloured by `currentColor`. */
export function BunaMark({ label, className }: MarkProps) {
	return (
		<svg
			viewBox={BUNA_B.viewBox}
			className={cn("inline-block h-[1em] w-auto shrink-0", className)}
			role={label ? "img" : undefined}
			aria-label={label || undefined}
			aria-hidden={label ? undefined : true}
			focusable="false"
		>
			<path d={BUNA_B.path} fill="currentColor" />
		</svg>
	)
}

/** The b on its green square, a quarter of the side round at the corners. */
export function BunaTile({ side, label, className }: MarkProps & { side: number }) {
	const { side: full, x, y, scale } = BUNA_ICON
	return (
		<svg
			viewBox={`0 0 ${full} ${full}`}
			width={side}
			height={side}
			className={cn("inline-block shrink-0", className)}
			role={label ? "img" : undefined}
			aria-label={label || undefined}
			aria-hidden={label ? undefined : true}
			focusable="false"
		>
			<rect data-ground width={full} height={full} rx={full / 4} className="fill-logo-ground" />
			<path
				d={BUNA_B.path}
				transform={`translate(${x} ${y}) scale(${scale})`}
				className="fill-logo-ink"
			/>
		</svg>
	)
}

/** The written name, drawn. Sized by its height; deep green, mint in the dark. */
export function BunaName({ label = "Buna", className }: MarkProps) {
	return (
		<svg
			viewBox={BUNA_NAME.viewBox}
			className={cn("inline-block h-[1em] w-auto shrink-0 text-logo-ground", className)}
			role={label ? "img" : undefined}
			aria-label={label || undefined}
			aria-hidden={label ? undefined : true}
			focusable="false"
		>
			<path d={BUNA_NAME.path} fill="currentColor" fillRule="evenodd" />
		</svg>
	)
}
