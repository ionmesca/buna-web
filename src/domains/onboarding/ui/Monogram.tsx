// A person's monogram disc: their initial on the monogram wash (native SettingsAtoms). Tonight's
// stand-in for the prototype's photo avatars, whose licence is unverified (PLAN 3.4 › S2).
// Decorative: the name beside it says who it is.
import { cn } from "@/design-system/cn"

export function initialOf(name: string): string {
	const letter = name.trim().match(/\p{L}|\p{N}/u)?.[0] ?? "?"
	return letter.toLocaleUpperCase()
}

export function Monogram({
	name,
	size = 40,
	className,
}: {
	name: string
	/** Pixels, or any CSS length (TableFaces sizes from its column). */
	size?: number | string
	className?: string
}) {
	const fontSize = typeof size === "number" ? Math.round(size * 0.42) : `calc(${size} * 0.42)`
	return (
		<span
			aria-hidden="true"
			className={cn(
				"inline-grid shrink-0 select-none place-items-center rounded-full bg-monogram-wash font-semibold text-monogram-ink",
				className,
			)}
			style={{ width: size, height: size, fontSize }}
		>
			{initialOf(name)}
		</span>
	)
}
