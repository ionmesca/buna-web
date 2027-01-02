// A dish as it stands on a table seen from above: round, whatever picture there is of it.
import { useState } from "react"
import { cn } from "../cn"
import { Thumb } from "./Thumb"

export interface RoundPicture {
	/** The dish by itself. */
	cutoutUrl?: string
	/** Its photo, or what is drawn of a recipe without one (`drawn`). */
	imageUrl?: string
	drawn?: boolean
}

/** The dish itself where Buna has it cut out, else its photo, round. One whose picture is not known shows
 *  its things from the list, standing in a row. */
export function RoundDish({
	picture,
	foods = [],
	className,
}: {
	picture?: RoundPicture
	/** Pictures of its ingredients. */
	foods?: readonly string[]
	className?: string
}) {
	const [lost, setLost] = useState<string>()
	const cutout = picture?.cutoutUrl
	if (cutout && cutout !== lost)
		return (
			<span className={cn("grid overflow-hidden rounded-full", className)}>
				<img
					src={cutout}
					alt=""
					onError={() => setLost(cutout)}
					// The picture has room around the dish.
					className="size-full scale-130 object-contain"
				/>
			</span>
		)
	if (!picture?.imageUrl && foods.length)
		return (
			<span
				className={cn(
					"flex items-end justify-center overflow-hidden rounded-full bg-muted px-[8%] pb-[20%]",
					className,
				)}
			>
				{foods.map((food) => (
					<img
						key={food}
						src={food}
						alt=""
						className={cn(
							"aspect-square min-w-0 object-contain object-bottom drop-shadow-[0_2px_2px_rgb(0_0_0/.16)]",
							foods.length > 1 ? "-mx-[4%] w-1/2" : "w-[86%]",
						)}
					/>
				))}
			</span>
		)
	return (
		<Thumb
			src={picture?.imageUrl}
			alt=""
			pale={picture?.drawn}
			className={cn("rounded-full", className)}
		/>
	)
}
