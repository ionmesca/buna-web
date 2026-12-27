// A dish photo with the image outline (native DishThumb), fetched only as it nears the screen, since
// a list or grid can hold hundreds. While it loads, the shimmer every loading state wears, after the
// short grace; it fades in over 250 ms once decoded, or shows at once when already cached. No photo, or one that fails: the dish's
// Plate Studio plate at once (the plain plate when the dish is unknown), never a spinner or a logo.
import { type ReactNode, useState } from "react"
import { cn } from "../cn"
import { PlateArt } from "./DishPlate"
import { FadeImage, ImageFrame } from "./FadeImage"

const RADIUS = { row: "rounded-row", card: "rounded-card", chip: "rounded-chip" } as const

export interface ThumbProps {
	src?: string | null
	/** Describes the photo; empty when the title beside it already names the dish. */
	alt: string
	/** Side in CSS pixels. Omit to size by className. */
	size?: number
	radius?: keyof typeof RADIUS
	/** The dish's title, so the fallback plate is the right one. Omit for the plain plate. */
	dish?: string
	/** The picture is drawn on cream, not a photo: dimmed in dark like every pale picture. */
	pale?: boolean
	/** Fetched at once, also while its page waits hidden: for what a list opens with. */
	soon?: boolean
	className?: string
}

function Face({
	src,
	alt,
	pale,
	soon,
	plate,
}: {
	src: string
	alt: string
	pale?: boolean
	soon?: boolean
	plate: ReactNode
}) {
	const [failed, setFailed] = useState(false)
	if (failed) return plate
	return (
		<FadeImage
			src={src}
			alt={alt}
			loading={soon ? "eager" : "lazy"}
			pale={pale}
			onError={() => setFailed(true)}
		/>
	)
}

export function Thumb(props: ThumbProps) {
	const { src, alt, size, radius = "row", dish, pale, soon, className } = props
	// A card's picture shows the table around the plate; any other thumb is a row's.
	const plate = (
		<PlateArt dish={dish} alt={alt} small={(size ?? 64) <= 128} row={radius !== "card"} />
	)
	return (
		<ImageFrame
			className={cn(RADIUS[radius], size ? undefined : "size-16", className)}
			style={size ? { width: size, height: size } : undefined}
		>
			{src ? <Face key={src} {...{ src, alt, pale, soon, plate }} /> : plate}
		</ImageFrame>
	)
}
