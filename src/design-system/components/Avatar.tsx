// A person's (or a household's) disc, native SettingsAtoms Avatar: their photo, or their initial on
// the monogram wash while it loads, when it fails and when there is none; the face glyph while nobody
// is named. Decorative: the name beside it, or the link around it, says who it is.
import { useState } from "react"
import { cn } from "../cn"
import { Icon } from "../icons/Icon"
import { FadeImage } from "./FadeImage"

/** The first letter or digit of a name, or null when it has none. */
export function initialOf(name: string): string | null {
	return name.match(/\p{L}|\p{N}/u)?.[0].toLocaleUpperCase() ?? null
}

export interface AvatarProps {
	name: string
	/** The person's picture, as their sign-in provider serves it. */
	photo?: string | null
	/** Pixels, or any CSS length. */
	size?: number | string
	className?: string
}

export function Avatar({ name, photo, size = 40, className }: AvatarProps) {
	const [failed, setFailed] = useState<string | null>(null)
	const initial = initialOf(name)
	const face = initial ?? <Icon name="avatar" size="md" />
	const letter = (
		<span className="absolute inset-0 grid place-items-center rounded-[inherit]">{face}</span>
	)
	return (
		<span
			aria-hidden="true"
			className={cn(
				"relative inline-block shrink-0 select-none overflow-hidden rounded-full font-semibold leading-none",
				"after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:shadow-image-outline",
				initial ? "bg-monogram-wash text-monogram-ink" : "bg-muted text-label-secondary",
				className,
			)}
			style={{
				width: size,
				height: size,
				fontSize: typeof size === "number" ? Math.round(size * 0.42) : `calc(${size} * 0.42)`,
			}}
		>
			{photo && photo !== failed ? (
				<FadeImage
					key={photo}
					src={photo}
					alt=""
					waiting={letter}
					referrerPolicy="no-referrer"
					onError={() => setFailed(photo)}
				/>
			) : (
				letter
			)}
		</span>
	)
}
