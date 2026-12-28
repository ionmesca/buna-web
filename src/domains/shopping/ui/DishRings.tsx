// The dishes the list is for, each in a ring that closes as its things are ticked, with how many are left.
// A press on one leaves only its things in colour on the list; the same press again brings all back.
import { useState } from "react"
import { cn } from "@/design-system/cn"
import { Thumb } from "@/design-system/components/Thumb"
import { Icon } from "@/design-system/icons/Icon"
import type { BagDish } from "../bag"
import { type DishPicture, useDishPictures } from "../dish-pictures"

/** Two rows of five; six to nine are parted evenly, so none stands alone. */
const ROW = 5
const MOST = 2 * ROW
/** A ring's width and the air after it, in percent of the card. */
const [WIDE, AIR] = [16, 4]

function Ring({ done }: { done: number }) {
	return (
		<svg
			viewBox="0 0 100 100"
			aria-hidden="true"
			className="absolute inset-0 size-full -rotate-90 overflow-visible"
		>
			<circle cx="50" cy="50" r="48" fill="none" strokeWidth="2.4" className="stroke-divider" />
			<circle
				cx="50"
				cy="50"
				r="48"
				fill="none"
				strokeWidth="3.6"
				strokeLinecap="round"
				pathLength={100}
				strokeDasharray="100 100"
				strokeDashoffset={100 - done * 100}
				className={cn(
					"stroke-status-success transition-[stroke-dashoffset,opacity] duration-(--dur-spring-progress) ease-progress",
					done === 0 && "opacity-0",
				)}
			/>
		</svg>
	)
}

/** The dish itself where Buna has it cut out, else its photo, round. One whose picture is not known shows
 *  its things from the list, standing in a row. */
export function RoundDish({
	picture,
	foods,
	className,
}: {
	picture?: DishPicture
	foods: readonly string[]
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

export function DishRings({
	dishes,
	chosen,
	onChoose,
}: {
	dishes: BagDish[]
	chosen: string | null
	onChoose(dish: string | null): void
}) {
	const pictures = useDishPictures()
	if (!dishes.length) return null
	const shown = dishes.slice(0, MOST)
	const inRow = shown.length > ROW ? Math.ceil(shown.length / 2) : ROW
	const width = inRow * (WIDE + AIR) - AIR
	return (
		<ul
			className="flex flex-wrap justify-center gap-y-lg"
			style={{ width: `${width}%`, columnGap: `${(AIR / width) * 100}%` }}
		>
			{shown.map(({ id, title, left, total, foods }) => (
				// A hair less than its share, so rounding never sends the last one down.
				<li key={id} style={{ width: `${(WIDE / width) * 100 - 0.1}%` }}>
					<button
						type="button"
						data-tip=""
						aria-pressed={chosen === id}
						aria-label={left ? `${title}, ${left} left` : `${title}, everything is there`}
						onClick={() => onChoose(chosen === id ? null : id)}
						className={cn(
							"press-scale group/dish flex w-full cursor-pointer flex-col items-center gap-sm rounded-card transition-opacity duration-(--dur-color) ease-out",
							chosen !== null && chosen !== id && "opacity-50",
						)}
					>
						<span className="relative block aspect-square w-full">
							<Ring done={(total - left) / total} />
							<RoundDish
								picture={pictures.get(id) ?? pictures.get(title)}
								foods={foods}
								className="absolute inset-[8%] size-auto transition-[scale] duration-(--dur-snappy-press) ease-snappy group-hover/dish:scale-105"
							/>
						</span>
						<span className="tabular flex h-5 items-center text-footnote whitespace-nowrap text-label-secondary">
							{left ? (
								`${left} left`
							) : (
								<Icon name="check" size="sm" className="text-status-success" />
							)}
						</span>
					</button>
				</li>
			))}
		</ul>
	)
}
