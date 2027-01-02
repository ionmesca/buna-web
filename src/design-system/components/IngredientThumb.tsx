// The leading square of any ingredient, grocery or pantry row (native IngredientThumb): the food, or
// its aisle's glyph, on muted. One glyph proportion at every size. The glyph stands while the picture
// loads and stays if it fails, so there is never a hole. The picture is a cut-out with its own shadow;
// a few foods still have a photo on white, which in light goes into the muted (`food-picture`).
import { type CSSProperties, useState } from "react"
import { aisleIcon } from "../art/aisles"
import { cn } from "../cn"
import { Icon, type IconName } from "../icons/Icon"
import { FadeImage, ImageFrame } from "./FadeImage"

export interface IngredientThumbProps {
	imageUrl?: string
	/** The backend's category, or an aisle: picks the glyph. */
	category?: string
	/** The glyph itself, for what has no aisle: a tin, a mixer. */
	icon?: IconName
	/** Side in CSS pixels. */
	size?: number
	/** Side on the desktop, when it differs. */
	desktopSize?: number
	/** Checked off or gathered: the square loses its colour. */
	dimmed?: boolean
	/** Inside a pill, which already holds the food: no square of its own. */
	bare?: boolean
	/** Fetched at once, also while its page waits hidden (as Thumb's). */
	soon?: boolean
	className?: string
}

export function IngredientThumb({
	imageUrl,
	category,
	icon = aisleIcon(category),
	size = 40,
	desktopSize = size,
	dimmed = false,
	bare = false,
	soon = false,
	className,
}: IngredientThumbProps) {
	const [failed, setFailed] = useState<string>()
	const glyph = (
		<span className="absolute inset-0 grid place-items-center text-[calc(var(--face)*0.4)] text-label-secondary">
			<Icon name={icon} />
		</span>
	)
	return (
		<ImageFrame
			className={cn(
				"food-picture size-(--face) [--face:var(--face-phone)] desktop:[--face:var(--face-desktop)]",
				"transition-[filter] duration-(--dur-cross-off) ease-out",
				dimmed && "grayscale-60",
				bare
					? "rounded-full bg-transparent"
					: cn("[&_img]:rounded-row [&_img]:p-[6%]", size < 40 ? "rounded-chip" : "rounded-row"),
				className,
			)}
			style={{ "--face-phone": `${size}px`, "--face-desktop": `${desktopSize}px` } as CSSProperties}
		>
			{imageUrl && imageUrl !== failed ? (
				<FadeImage
					key={imageUrl}
					src={imageUrl}
					alt=""
					loading={soon ? "eager" : "lazy"}
					waiting={glyph}
					onError={() => setFailed(imageUrl)}
				/>
			) : (
				glyph
			)}
		</ImageFrame>
	)
}
