// The shopping bag: what is ticked looks out of it. A thing keeps its place while it is in there (bag.ts),
// and flies in from its row when it is ticked (bag-flight.ts). Only things cut out of their ground stand in
// it; a photo on white is counted and left out.
import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { cn } from "@/design-system/cn"
import { bagDishes, EMPTY_BAG, fillBag, isCutOut } from "../bag"
import type { Grocery } from "../rules"
import { arrive } from "./bag-flight"

export interface Thing {
	id: string
	imageUrl: string
}

/** The seven places, in percent of the bag's square: from the left, from the bottom, how wide, how turned.
 *  The first three stand behind the others. */
const PLACE = [
	[17, 59, 28, -8],
	[55, 60, 28, 9],
	[36, 63, 30, 0],
	[13, 52, 26, -12],
	[61, 52, 26, 10],
	[40, 51, 28, 5],
	[28, 55, 24, -6],
] as const

const BAG = "/art/table/bag.webp"
const WHOLE = "absolute inset-x-0 bottom-0 h-[84%] w-full object-contain"

/** The list as the bag shows it. The places are kept here, so whoever draws the bag can come and go. */
export function useBag(lines: Grocery[]) {
	const things = new Map(
		lines.flatMap(({ id, checked, imageUrl }) =>
			checked && isCutOut(imageUrl) ? [[id, { id, imageUrl }] as const] : [],
		),
	)
	const [bag, setBag] = useState(EMPTY_BAG)
	const now = fillBag(bag, [...things.keys()])
	if (now !== bag) setBag(now)
	return {
		places: now.places.map((id) => (id === undefined ? undefined : things.get(id))),
		done: lines.filter((line) => line.checked).length,
		total: lines.length,
		dishes: bagDishes(lines),
	}
}

export type BagFacts = ReturnType<typeof useBag>

function InTheBag({ thing, place, comes }: { thing: Thing; place: number; comes: boolean }) {
	const ref = useRef<HTMLImageElement>(null)
	/** It came while the bag was looked at. */
	const came = useRef(comes)
	const { id } = thing
	useLayoutEffect(() => (came.current && ref.current ? arrive(ref.current, id) : undefined), [id])
	const [left, bottom, width, turn] = PLACE[place] ?? PLACE[0]
	return (
		<img
			ref={ref}
			src={thing.imageUrl}
			alt=""
			data-in-the-bag={id}
			className={cn(
				"absolute aspect-square object-contain object-bottom drop-shadow-[0_3px_4px_rgb(0_0_0/.24)]",
				place < 3 ? "z-[1]" : "z-[2]",
			)}
			style={{ left: `${left}%`, bottom: `${bottom}%`, width: `${width}%`, rotate: `${turn}deg` }}
		/>
	)
}

export function Bag({
	places,
	full,
	className,
}: {
	places: ReadonlyArray<Thing | undefined>
	/** Everything on the list is in it. */
	full: boolean
	className?: string
}) {
	const [open, setOpen] = useState(false)
	useEffect(() => setOpen(true), [])
	return (
		<div
			aria-hidden="true"
			data-bag=""
			data-full={full || undefined}
			className={cn("relative isolate aspect-square origin-bottom", className)}
		>
			<img src={BAG} alt="" className={cn(WHOLE, "drop-shadow-[0_8px_12px_rgb(0_0_0/.12)]")} />
			{places.map((thing, place) =>
				thing ? <InTheBag key={thing.id} {...{ thing, place }} comes={open} /> : null,
			)}
			{/* The front of it once more, from the rim down, so things stand inside. */}
			<img src={BAG} alt="" className={cn(WHOLE, "z-[3] [clip-path:inset(19.6%_0_0)]")} />
		</div>
	)
}
