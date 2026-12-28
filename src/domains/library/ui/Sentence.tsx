// "We have some time and things in the fridge, and feel like anything": the Library asked the way a person
// would. Each gap is a menu of one choice; chosen, it turns to ink, says the choice and has its own ✕. What
// is chosen narrows Everything, and the cookie picks from the same recipes. A gap with nothing to choose
// from (no cuisine anywhere) is not asked.
import { type ReactNode, useRef } from "react"
import { cn } from "@/design-system/cn"
import { AdaptiveMenu, type MenuRow } from "@/design-system/components/AdaptiveMenu"
import { Icon } from "@/design-system/icons/Icon"
import { formatDuration } from "@/lib/duration"
import type { Facets, LibraryFilter } from "../browse"
import { foodOf } from "../foods"

const TIMES = [20, 30, 45] as const

const foodPicture = (id: string) => `/art/food/${id}.webp`

function saidTime({ maxMinutes, evening }: LibraryFilter) {
	if (evening) return "all evening"
	if (maxMinutes.length === 0) return undefined
	const minutes = Math.max(...maxMinutes)
	if (minutes === 60) return "an hour"
	return minutes < 60 ? `${minutes} minutes` : formatDuration(minutes)
}

interface GapProps {
	/** The menu's name, and its title on a phone. */
	ask: string
	/** What the sentence says while nothing is chosen. */
	open: string
	said?: string
	picture?: string
	rows: readonly MenuRow[]
	onClear(): void
}

function Gap({ ask, open, said, picture, rows, onClear }: GapProps) {
	const gap = useRef<HTMLSpanElement>(null)
	return (
		<span
			ref={gap}
			className={cn(
				"relative -top-0.5 inline-flex h-(--touch-target) max-w-full items-stretch rounded-row align-middle desktop:h-10.5",
				"transition-[background-color,color] duration-(--dur-color) ease-out",
				said ? "bg-label-primary text-background" : "bg-muted text-label-secondary",
			)}
		>
			<AdaptiveMenu
				label={ask}
				align="start"
				sections={[{ rows }]}
				trigger={
					<button
						type="button"
						aria-label={`${said ?? open}, ${ask}`}
						className={cn(
							"press-scale flex min-w-0 cursor-pointer items-center gap-sm rounded-[inherit] px-md outline-offset-2",
							said ? "pr-xs" : "hover-wash",
						)}
					>
						{picture ? (
							<img src={picture} alt="" className="size-7.5 shrink-0 object-contain" />
						) : null}
						<span className="truncate">{said ?? open}</span>
						{said ? null : <Icon name="chevronDown" size="xs" />}
					</button>
				}
			/>
			{said ? (
				<button
					type="button"
					aria-label={`Clear ${said}`}
					// The ✕ goes with the choice: the gap it stood in is next.
					onClick={() => {
						gap.current?.querySelector("button")?.focus({ preventScroll: true })
						onClear()
					}}
					className="press-scale grid w-9 shrink-0 cursor-pointer place-items-center rounded-[inherit] opacity-70 outline-offset-2"
				>
					<Icon name="close" size="xs" />
				</button>
			) : null}
		</span>
	)
}

export interface SentenceProps {
	facets: Facets
	filter: LibraryFilter
	/** Whether a recipe would answer it: a choice that leaves none is not offered. */
	fits(filter: LibraryFilter): boolean
	onFilter(filter: LibraryFilter): void
}

/** One choice of a gap, and the sentence with it. */
interface Choice extends Pick<MenuRow, "label" | "picture" | "selected"> {
	wish: LibraryFilter
}

/** Those that would find something, and the one that is on; all of them where none would. */
function rowsOf(choices: Choice[], { fits, onFilter }: Pick<SentenceProps, "fits" | "onFilter">) {
	const found = choices.filter(({ selected, wish }) => selected || fits(wish))
	return (found.length > 0 ? found : choices).map(({ wish, ...row }) => ({
		...row,
		onSelect: () => onFilter(wish),
	}))
}

function TimeGap({ filter, fits, onFilter }: Omit<SentenceProps, "facets">) {
	const { maxMinutes, evening } = filter
	const free = { ...filter, maxMinutes: [], evening: undefined }
	return (
		<Gap
			ask="How long?"
			open="some time"
			said={saidTime(filter)}
			rows={rowsOf(
				[
					...TIMES.map((minutes) => ({
						label: `${minutes} minutes or less`,
						selected: !evening && maxMinutes.length > 0 && Math.max(...maxMinutes) === minutes,
						wish: { ...free, maxMinutes: [minutes] },
					})),
					{
						label: "An hour or more",
						selected: Boolean(evening),
						wish: { ...free, evening: true },
					},
				],
				{ fits, onFilter },
			)}
			onClear={() => onFilter(free)}
		/>
	)
}

function FoodGap({ facets, filter, fits, onFilter }: SentenceProps) {
	const food = foodOf(filter.food)
	return (
		<Gap
			ask="What with?"
			open="things in the fridge"
			said={food?.label.toLowerCase()}
			picture={food && foodPicture(food.id)}
			rows={rowsOf(
				facets.foods.map(({ id, label }) => ({
					label,
					picture: foodPicture(id),
					selected: id === food?.id,
					wish: { ...filter, food: id },
				})),
				{ fits, onFilter },
			)}
			onClear={() => onFilter({ ...filter, food: undefined })}
		/>
	)
}

function CuisineGap({ facets, filter, fits, onFilter }: SentenceProps) {
	const { cuisines } = filter
	return (
		<Gap
			ask="From where?"
			open="anything"
			said={cuisines.join(" or ") || undefined}
			rows={rowsOf(
				facets.cuisines.map((cuisine) => ({
					label: cuisine,
					selected: cuisines.length === 1 && cuisines[0] === cuisine,
					wish: { ...filter, cuisines: [cuisine] },
				})),
				{ fits, onFilter },
			)}
			onClear={() => onFilter({ ...filter, cuisines: [] })}
		/>
	)
}

/** A gap and the comma after it, on one line. */
const Together = ({ children }: { children: ReactNode }) => (
	<span className="whitespace-nowrap">{children}</span>
)

export function Sentence(props: SentenceProps) {
	const { facets, filter } = props
	const food = facets.foods.length > 0 || filter.food
	const cuisine = facets.cuisines.length > 0 || filter.cuisines.length > 0
	return (
		<p className="max-w-[19em] text-pretty text-display leading-[1.65] text-label-primary">
			We have <TimeGap {...props} />
			{food ? (
				<>
					{" and "}
					<Together>
						<FoodGap {...props} />
						{cuisine ? "," : null}
					</Together>
				</>
			) : null}
			{cuisine ? (
				<>
					{" and feel like "}
					<CuisineGap {...props} />
				</>
			) : null}
		</p>
	)
}
