// The pantry as a shelf: what is at home stands on it, staples first. A press takes a thing down because it
// is used up: it goes on the list, with Undo in the message. Only things cut out of their ground stand on
// it; the list under or beside it has everything.
import type { MouseEvent } from "react"
import { ListMotion, listItem } from "@/design-system/components/ListMotion"
import { isCutOut } from "../bag"
import type { PantryEntry } from "../data"
import type { Beside } from "./BagCard"

/** A shelf's length and how many of them, on a phone over the list and in the card beside it. */
const SIZE = { over: { long: 4, high: 1 }, beside: { long: 5, high: 4 } } as const

function Shelves({
	items,
	place,
	onUsed,
}: {
	items: PantryEntry[]
	place: keyof typeof SIZE
	onUsed(item: PantryEntry, press: MouseEvent): void
}) {
	const { long, high } = SIZE[place]
	const things = items.filter((item) => isCutOut(item.imageUrl)).slice(0, long * high)
	const rows = Array.from({ length: Math.ceil(things.length / long) }, (_, at) =>
		things.slice(at * long, (at + 1) * long),
	)
	return (
		<ListMotion
			order={things.map((item) => item.id)}
			layout="grid"
			className="flex w-full flex-col gap-xl"
		>
			{rows.map((row, at) => (
				// biome-ignore lint/suspicious/noArrayIndexKey: a shelf is its place on the wall
				<div key={at}>
					<ul className="relative z-[1] -mb-2.25 flex items-end px-[5%]">
						{row.map((item) => (
							<li key={item.id} {...listItem(item.id)} className="flex w-1/5 grow justify-center">
								<button
									type="button"
									data-tip=""
									aria-label={`${item.name}, used up: put it on the list`}
									onClick={(press) => onUsed(item, press)}
									className="press-scale flex aspect-square w-full max-w-24 cursor-pointer items-end rounded-card transition-[translate,scale,opacity] duration-(--dur-snappy-press) ease-snappy hover:-translate-y-1"
								>
									<img
										src={item.imageUrl}
										alt=""
										className="size-full object-contain object-bottom drop-shadow-[0_5px_4px_rgb(0_0_0/.2)]"
									/>
								</button>
							</li>
						))}
					</ul>
					<img
						src="/art/table/shelf.webp"
						alt=""
						className="h-auto w-full drop-shadow-[0_8px_12px_rgb(0_0_0/.14)]"
					/>
				</div>
			))}
		</ListMotion>
	)
}

export function PantryShelf({
	items,
	Beside,
	onUsed,
}: {
	items: PantryEntry[]
	Beside?: Beside
	onUsed(item: PantryEntry, press: MouseEvent): void
}) {
	if (!items.some((item) => isCutOut(item.imageUrl))) return null
	if (!Beside)
		return (
			<div className="px-lg pt-xs pb-lg desktop:max-w-125">
				<Shelves {...{ items, onUsed }} place="over" />
			</div>
		)
	return (
		<Beside title="From your shelf">
			<div className="mx-auto flex w-full max-w-125 flex-1 flex-col justify-center px-xl py-lg">
				<Shelves {...{ items, onUsed }} place="beside" />
			</div>
		</Beside>
	)
}
