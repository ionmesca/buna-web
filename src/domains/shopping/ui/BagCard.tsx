// Where the bag stands: on the desktop in the card beside the list, with the dishes the list is for under
// it, and on a phone over the list, where it scrolls away.
import type { ComponentType, ReactNode } from "react"
import { RollingCount } from "@/design-system/components/RollingCount"
import { Bag, type BagFacts } from "./Bag"
import { DishRings } from "./DishRings"

/** The shell's card beside the list. */
export type Beside = ComponentType<{ title: string; onClose?(): void; children: ReactNode }>

function Count({ done, total }: Pick<BagFacts, "done" | "total">) {
	return (
		<>
			<span aria-hidden="true">
				<RollingCount value={done} /> of <RollingCount value={total} />
			</span>
			<span className="sr-only">
				{done} of {total}
			</span>
		</>
	)
}

export function BagBeside({
	bag: { places, done, total, dishes },
	Beside,
	dish,
	onDish,
	share,
}: {
	bag: BagFacts
	Beside: Beside
	/** The first list says that it can be shared. */
	share: ReactNode
	/** The one dish whose things the list shows in colour. */
	dish: string | null
	onDish(dish: string | null): void
}) {
	const full = total > 0 && done === total
	return (
		<Beside title="In the bag">
			<div className="flex flex-1 flex-col items-center justify-center gap-lg px-xl py-lg text-center">
				<Bag {...{ places, full }} className="w-full max-w-82" />
				<p className="min-h-8.5 text-display text-label-primary">
					{full ? "That's everything" : total ? <Count {...{ done, total }} /> : null}
				</p>
				{share}
				<DishRings dishes={dishes} chosen={dish} onChoose={onDish} />
			</div>
		</Beside>
	)
}

export function BagHeader({
	bag: { places, done, total },
	share,
}: {
	bag: BagFacts
	share: ReactNode
}) {
	const full = done === total
	return (
		<div className="flex items-center justify-between gap-lg px-xl pb-sm desktop:max-w-[45rem] desktop:px-lg">
			<div className="flex min-w-0 flex-col items-start gap-md">
				<p className="flex flex-col">
					<span className="text-display text-label-primary">
						{full ? "All in the bag" : <Count {...{ done, total }} />}
					</span>
					{full ? null : <span className="text-body text-label-secondary">in the bag</span>}
				</p>
				{share}
			</div>
			<Bag
				{...{ places, full }}
				className="w-43 max-w-1/2 shrink-0 [@media(max-height:30rem)]:w-28"
			/>
		</div>
	)
}
