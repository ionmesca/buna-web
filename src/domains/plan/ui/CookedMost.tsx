// The dishes the household cooks most, as photo prints held up by b stickers: beside History on the desktop,
// and as a strip over it on a phone and in a narrow window. A print opens its recipe; its button plans the dish again.
import { cn } from "@/design-system/cn"
import { DaySticker } from "@/design-system/components/DaySticker"
import { IconButton } from "@/design-system/components/IconButton"
import { Thumb } from "@/design-system/components/Thumb"
import { type CookedDish, cookedTimes } from "../cooked-most"
import { recipeHref } from "../links"
import { PlanLink, usePlanHost } from "./context"

/** How each print hangs and which day's colour holds it: hung by hand, so no two alike. */
const HUNG = [
	{ print: "-rotate-[1.6deg]", sticker: "-rotate-3", colour: 2 },
	{ print: "rotate-[1.2deg]", sticker: "rotate-[5deg]", colour: 5 },
	{ print: "rotate-[0.8deg]", sticker: "rotate-2", colour: 1 },
	{ print: "-rotate-[1.4deg]", sticker: "-rotate-[4deg]", colour: 4 },
	{ print: "-rotate-[0.6deg]", sticker: "rotate-6", colour: 0 },
	{ print: "rotate-[1.8deg]", sticker: "rotate-0", colour: 3 },
] as const

function Print({ dish, at, strip }: { dish: CookedDish; at: number; strip: boolean }) {
	const host = usePlanHost()
	const { meal, times } = dish
	const hung = HUNG[at % HUNG.length] ?? HUNG[0]
	const how = cookedTimes(times)
	return (
		<li
			className={cn(
				"group/print relative min-w-0 rounded-chip bg-sticker-edge p-sm pb-xs text-day-ink shadow-card-lift",
				strip ? "w-53 shrink-0 snap-start" : "even:top-3.5",
				hung.print,
			)}
		>
			<span className="absolute -top-5 left-1/2 z-[1] w-11 -translate-x-1/2">
				<DaySticker
					weekday={hung.colour}
					className={cn(
						"w-full transition-[scale] duration-(--dur-hover) ease-out pointer-fine:group-hover/print:scale-108",
						hung.sticker,
					)}
				/>
			</span>
			<PlanLink
				href={recipeHref(meal) ?? ""}
				onOpen={() => host.openRecipe(meal)}
				aria-label={`${meal.title}. ${how}`}
				data-opens-beside=""
				className="block rounded-chip after:absolute after:inset-0"
			>
				<Thumb src={meal.imageUrl} alt="" radius="chip" className="aspect-5/4 h-auto w-full" />
				<span className="flex min-h-13 flex-col justify-center gap-0.5 pr-10 pl-0.5">
					<span className="truncate text-subtitle-strong">{meal.title}</span>
					<span className="text-footnote opacity-75">{how}</span>
				</span>
			</PlanLink>
			<IconButton
				icon="addToPlan"
				size="adaptive"
				aria-label={`Plan ${meal.title} again`}
				onClick={() => host.openAddMeal({ recipe: meal.recipeId })}
				className="absolute right-0.5 bottom-1.5 text-current desktop:right-xs desktop:bottom-2.5"
			/>
		</li>
	)
}

export function CookedMost({
	dishes,
	strip,
}: {
	dishes: readonly CookedDish[]
	/** Over the list, in one row that scrolls sideways; else two by two in a card of their own. */
	strip: boolean
}) {
	return (
		<ul
			aria-label="Cooked most"
			className={
				strip
					? "flex snap-x snap-proximity scroll-px-xl gap-lg overflow-x-auto px-xl pt-9 pb-xl [scrollbar-width:none] desktop:scroll-px-lg desktop:px-lg"
					: "grid grid-cols-2 gap-x-xl gap-y-9 px-xl pt-8 pb-xxl"
			}
		>
			{dishes.map((dish, at) => (
				<Print key={dish.meal.key} {...{ dish, at, strip }} />
			))}
		</ul>
	)
}
