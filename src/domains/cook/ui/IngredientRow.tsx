// One ingredient as Cook shows it, in a step or in a list: the food itself, its name, how much of it, and
// the same in the recipe's other measure under that ("113 g", "1 stick"). Where it can be opened the whole
// row is the button.
import type { ReactNode } from "react"
import { cn } from "@/design-system/cn"
import { IngredientThumb } from "@/design-system/components/IngredientThumb"
import type { Chip } from "./ingredients"

const SIZE = {
	/** To be read from the stove. */
	step: {
		picture: 60,
		row: "min-h-20 gap-lg py-sm",
		name: "text-[calc(var(--type-unit)*1.1875)] leading-[calc(var(--type-unit)*1.5)]",
		amount: "text-[calc(var(--type-unit)*1.3125)] leading-[calc(var(--type-unit)*1.5625)]",
	},
	/** A step with many: smaller, so they still stand in one look. */
	many: {
		picture: 44,
		row: "min-h-15 gap-md py-1.5",
		name: "text-body",
		amount: "text-section",
	},
	list: { picture: 44, row: "min-h-15 gap-md py-1.5", name: "text-body", amount: "text-body" },
} as const

export function IngredientRow({
	chip,
	size,
	quiet = "text-label-secondary",
	picture,
	onOpen,
	className,
}: {
	chip: Chip
	size: keyof typeof SIZE
	/** The ink of the smaller words. */
	quiet?: string
	/** Classes for the food's picture. */
	picture?: string
	onOpen?: (index: number, use: string) => void
	className?: string
}) {
	const look = SIZE[size]
	const { ingredient, index } = chip
	const under = [chip.also, chip.inAll ? "in all" : undefined].filter(Boolean).join(" ")
	const row = cn("flex w-full items-center text-left", look.row, className)
	const inside: ReactNode = (
		<>
			{ingredient ? (
				<IngredientThumb
					bare
					size={look.picture}
					category={ingredient.category}
					imageUrl={ingredient.imageUrl}
					className={picture}
				/>
			) : null}
			<span className="flex min-w-0 flex-1 flex-col">
				<span className={cn("[overflow-wrap:anywhere]", look.name)}>{chip.name}</span>
				{ingredient?.notes ? (
					<span className={cn("line-clamp-2 text-footnote", quiet)}>{ingredient.notes}</span>
				) : null}
			</span>{" "}
			{chip.amount ? (
				<span className="tabular flex shrink-0 flex-col whitespace-nowrap text-right">
					<span className={cn("font-bold", look.amount)}>{chip.amount}</span>{" "}
					{under ? <span className={cn("text-footnote", quiet)}>{under}</span> : null}
				</span>
			) : null}
		</>
	)
	if (!onOpen || index === undefined) return <div className={row}>{inside}</div>
	return (
		<button
			type="button"
			onClick={() => onOpen(index, chip.key)}
			className={cn(row, "press-row cursor-pointer")}
		>
			{inside}
		</button>
	)
}
