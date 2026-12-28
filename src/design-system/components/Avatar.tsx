// A person's (or a household's) disc, native SettingsAtoms Avatar: their own photo, else the animal or
// face of Buna's they go by, else their initial on the monogram wash, which also stands in while a
// picture loads and when it fails; the face glyph while nobody is named. Decorative: the name beside
// it, or the link around it, says who it is.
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
	/** One of Buna's own pictures (art/people.ts), by name: what they go by without a photo. */
	picture?: string | null
	/** Pixels, or any CSS length. */
	size?: number | string
	className?: string
}

const drawn = (picture?: string | null) =>
	picture && /^[a-z0-9-]+$/.test(picture) ? `/art/people/${picture}.webp` : null

export function Avatar({ name, photo, picture, size = 40, className }: AvatarProps) {
	const [failed, setFailed] = useState<readonly string[]>([])
	const src = [photo, drawn(picture)].find((each) => each && !failed.includes(each))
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
			{src ? (
				<FadeImage
					key={src}
					src={src}
					alt=""
					waiting={letter}
					referrerPolicy="no-referrer"
					onError={() => setFailed([...failed, src])}
				/>
			) : (
				letter
			)}
		</span>
	)
}
