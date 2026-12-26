// The leading square of any ingredient, grocery or pantry row (native IngredientThumb): the item's
// photo, or its aisle's glyph on muted. One radius (8) and one glyph proportion at every size. The
// glyph stands while the photo loads and stays if it fails, so there is never a hole.
import { type CSSProperties, useState } from "react"
import { aisleIcon } from "../art/aisles"
import { cn } from "../cn"
import { Icon } from "../icons/Icon"
import { FadeImage, ImageFrame } from "./FadeImage"

export interface IngredientThumbProps {
	imageUrl?: string
	/** The backend's category, or an aisle: picks the glyph. */
	category?: string
	/** Side in CSS pixels. */
	size?: number
	/** Side on the desktop, when it differs. */
	desktopSize?: number
	/** Checked off or gathered: the square loses its colour. */
	dimmed?: boolean
	/** On a recipe the food lies on the page itself: no square, no outline. */
	bare?: boolean
	className?: string
}

export function IngredientThumb({
	imageUrl,
	category,
	size = 40,
	desktopSize = size,
	dimmed = false,
	bare = false,
	className,
}: IngredientThumbProps) {
	const [failed, setFailed] = useState<string>()
	const glyph = (
		<span className="absolute inset-0 grid place-items-center text-[calc(var(--face)*0.4)] text-label-secondary">
			<Icon name={aisleIcon(category)} />
		</span>
	)
	return (
		<ImageFrame
			className={cn(
				"size-(--face) rounded-chip [--face:var(--face-phone)] desktop:[--face:var(--face-desktop)]",
				"transition-[filter] duration-(--dur-cross-off) ease-out",
				dimmed && "grayscale-60",
				bare && "bare-picture bg-transparent",
				className,
			)}
			style={{ "--face-phone": `${size}px`, "--face-desktop": `${desktopSize}px` } as CSSProperties}
		>
			{imageUrl && imageUrl !== failed ? (
				<FadeImage
					key={imageUrl}
					src={imageUrl}
					alt=""
					loading="lazy"
					waiting={glyph}
					pale
					onError={() => setFailed(imageUrl)}
				/>
			) : (
				glyph
			)}
		</ImageFrame>
	)
}
