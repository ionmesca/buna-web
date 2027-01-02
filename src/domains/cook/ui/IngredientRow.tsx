// One ingredient as Cook shows it, in a step or in a list: the food itself, its name, how much of it, and
// the same in the recipe's other measure under that ("113 g", "1 stick"). Where it can be opened the whole
// row is the button. A step that takes many shows them as tiles.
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
	list: { picture: 44, row: "min-h-15 gap-md py-1.5", name: "text-body", amount: "text-body" },
} as const

interface IngredientProps {
	chip: Chip
	/** The ink of the smaller words. */
	quiet?: string
	/** Classes for the food's picture. */
	picture?: string
	onOpen?: (index: number, use: string) => void
	className?: string
}

const underOf = (chip: Chip) =>
	[chip.also, chip.inAll ? "in all" : undefined].filter(Boolean).join(" ")

export function IngredientRow({
	chip,
	size,
	quiet = "text-label-secondary",
	picture,
	onOpen,
	className,
}: IngredientProps & { size: keyof typeof SIZE }) {
	const look = SIZE[size]
	const { ingredient } = chip
	const under = underOf(chip)
	return (
		<Opens chip={chip} onOpen={onOpen} className={cn(look.row, className)}>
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
		</Opens>
	)
}

/** One of many in a step: two stand beside each other, each with its amount under its name. Its note
 *  shows once it is opened, or here where another has the same name ("cold", "melted"). */
export function IngredientTile({
	chip,
	isNamesake,
	quiet,
	picture,
	onOpen,
	className,
}: IngredientProps & { isNamesake: boolean }) {
	const { ingredient } = chip
	const under = underOf(chip)
	return (
		<Opens chip={chip} onOpen={onOpen} className={cn("min-h-14 gap-sm py-1.5", className)}>
			{ingredient ? (
				<IngredientThumb
					bare
					size={40}
					category={ingredient.category}
					imageUrl={ingredient.imageUrl}
					className={picture}
				/>
			) : null}
			<span className="flex min-w-0 flex-1 flex-col">
				<span className="line-clamp-2 text-subtitle [overflow-wrap:anywhere]">{chip.name}</span>{" "}
				{isNamesake && ingredient?.notes ? (
					<span className={cn("line-clamp-2 text-footnote", quiet)}>{ingredient.notes}</span>
				) : null}{" "}
				{chip.amount ? (
					<span className="tabular text-body [overflow-wrap:anywhere]">
						<span className="font-bold">{chip.amount}</span>{" "}
						{under ? (
							<span className={cn("inline-block text-footnote", quiet)}>{under}</span>
						) : null}
					</span>
				) : null}
			</span>
		</Opens>
	)
}

/** The whole of it is the button, where there is something to open. */
function Opens({
	chip: { index, key },
	onOpen,
	className,
	children,
}: Pick<IngredientProps, "chip" | "onOpen"> & { className: string; children: ReactNode }) {
	const row = cn("flex w-full items-center text-left", className)
	if (!onOpen || index === undefined) return <div className={row}>{children}</div>
	return (
		<button
			type="button"
			onClick={() => onOpen(index, key)}
			className={cn(row, "press-row cursor-pointer")}
		>
			{children}
		</button>
	)
}
