// A dish by itself: cut out where Buna has it so, else the household's own photo as a whole picture, else
// a clean plate. It fills the width it is given.
import { useState } from "react"
import { cn } from "@/design-system/cn"
import { FadeImage } from "@/design-system/components/FadeImage"
import { Thumb } from "@/design-system/components/Thumb"
import type { DishPictures } from "../pictures"

const SHADOW = "drop-shadow-[0_8px_12px_rgb(0_0_0/.12)]"

/**
 * A dish's pictures as they can be shown: one whose cut-out does not open is shown by its photo. `lose`
 * says that it did not.
 */
export function useDishPictures(dish: DishPictures | undefined) {
	const [lost, setLost] = useState<string>()
	const cutout = dish?.cutoutUrl
	const shown: DishPictures =
		cutout && cutout === lost ? { imageUrl: dish.imageUrl, drawn: dish.drawn } : { ...dish }
	/** What it stands on the table as: by itself between fork and knife, or as a framed photo. */
	const framed = !shown.cutoutUrl && Boolean(shown.imageUrl)
	return { shown, framed, lose: () => setLost(cutout) }
}

export const Plate = () => (
	<img src="/art/table/plate.webp" alt="" className={cn("block h-auto w-full", SHADOW)} />
)

export function DishPicture({
	shown,
	lose,
	className,
}: {
	shown: DishPictures
	lose: () => void
	className?: string
}) {
	if (shown.cutoutUrl)
		return (
			<span className={cn("grid aspect-square", className)}>
				{/* The picture has room around the dish, so it reaches out of its place. */}
				<span className={cn("relative size-full scale-130", SHADOW)}>
					<FadeImage
						key={shown.cutoutUrl}
						src={shown.cutoutUrl}
						alt=""
						loading="eager"
						waiting={null}
						onError={lose}
					/>
				</span>
			</span>
		)
	if (!shown.imageUrl)
		return (
			<span className={cn("block", className)}>
				<Plate />
			</span>
		)
	return (
		<Thumb
			src={shown.imageUrl}
			alt=""
			pale={shown.drawn}
			soon
			className={cn("aspect-3/2 h-auto rounded-panel shadow-card-lift", className)}
		/>
	)
}
