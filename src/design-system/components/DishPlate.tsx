// The face of a dish with no picture, or whose picture fails: one clean plate, the one the evening's
// table is set with, on the frame's own ground. The same for every dish: the words beside it say which.
// Never a logo, never a drawing. Always still: it lives in lists and grids.
import { useState } from "react"
import { cn } from "../cn"
import { FadeImage, ImageFrame } from "./FadeImage"

/** The plate, filling the nearest positioned frame. A card shows more of the table than a row does. */
export function PlateArt({ alt = "", row = false }: { alt?: string; row?: boolean }) {
	return (
		<img
			src="/art/table/plate.webp"
			alt={alt}
			decoding="sync"
			className={cn(
				"absolute inset-0 m-auto object-contain drop-shadow-[0_4px_8px_rgb(0_0_0/.1)]",
				row ? "size-4/5" : "size-[68%]",
			)}
		/>
	)
}

/** What there is to show of a dish: its photo, or the picture drawn from its ingredients. */
export interface DishFaceProps {
	imageUrl?: string
	/** Drawn on cream, not a photo. */
	drawn?: boolean
}

/** The dish itself, filling the nearest image frame: its picture, else (or when that fails) the plate. */
export function DishFace({ imageUrl, drawn }: DishFaceProps) {
	const [failed, setFailed] = useState<string>()
	if (!imageUrl || failed === imageUrl) return <PlateArt />
	return (
		<FadeImage
			key={imageUrl}
			src={imageUrl}
			alt=""
			pale={drawn}
			onError={() => setFailed(imageUrl)}
		/>
	)
}

export type DishPlateSize = "thumb" | "card" | "hero"

const FRAME: Record<DishPlateSize, string> = {
	thumb: "size-16 rounded-row",
	card: "aspect-[4/3] w-full rounded-card",
	hero: "aspect-[4/3] w-full",
}

export interface DishPlateProps {
	/** `thumb` (rows, pickers), `card` (4:3 cards), `hero` (the Read page). */
	size?: DishPlateSize
	/** Usually empty: the title beside the plate names the dish. */
	alt?: string
	/** Overrides the size's default frame (dimensions, radius). */
	className?: string
}

export function DishPlate({ size = "card", alt = "", className }: DishPlateProps) {
	return (
		<ImageFrame className={cn(FRAME[size], className)}>
			<PlateArt alt={alt} row={size === "thumb"} />
		</ImageFrame>
	)
}
