// The dishes the list is for, each in a ring that closes as its things are ticked, with how many are left.
// A press on one leaves only its things in colour on the list; the same press again brings all back.
import { cn } from "@/design-system/cn"
import { RoundDish } from "@/design-system/components/RoundDish"
import { Icon } from "@/design-system/icons/Icon"
import type { BagDish } from "../bag"
import { useDishPictures } from "../dish-pictures"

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
