// What a run put on the plan, as it stands there: each dish with its day's sticker, a tap away from its
// evening. Undone, the plates go pale where they are.
import { type CSSProperties, useState } from "react"
import { cn } from "@/design-system/cn"
import { DaySticker } from "@/design-system/components/DaySticker"
import { RoundDish, type RoundPicture } from "@/design-system/components/RoundDish"
import { weekdayOf } from "@/lib/days"
import { longestWord } from "@/lib/longest-word"
import { type Dish, useDishes } from "../dishes"
import { receiptOf } from "../receipts"
import type { ChatChange } from "../rules"
import { useEntrance } from "./motion"
import { Tappable } from "./Tappable"

/** The plan knows the dish cut out; the receipt at most its photo, which is surer than another dish of the
 *  same name. */
function pictureOf(change: ChatChange, dishes: readonly Dish[]): RoundPicture | undefined {
	const called = dishes.filter(({ title }) => title === change.recipeTitle)
	const planned = called.find(({ slotId }) => slotId === change.slotId)
	if (planned) return planned.picture
	return change.imageUrl ? { imageUrl: change.imageUrl } : called[0]?.picture
}

function Plate({ change, runId, undone }: { change: ChatChange; runId: string; undone: boolean }) {
	const gone = undone || change.undone === true
	const dishes = useDishes()
	const found = dishes.status === "ready" ? pictureOf(change, dishes.data) : undefined
	// It keeps the picture it came with: an undone dinner is no longer on the plan to be looked up.
	const [kept, keep] = useState(found)
	if (found && !kept) keep(found)
	const { subtitle } = receiptOf(change)
	const meal = change.mealType && change.mealType !== "dinner" ? change.mealType : undefined
	return (
		<Tappable
			change={change}
			runId={runId}
			undone={gone}
			press="press-scale"
			className="flex w-full flex-col items-center gap-sm text-center"
		>
			<span
				className={cn(
					"relative w-full max-w-28 transition-[opacity,filter] duration-(--dur-color)",
					gone && "opacity-50 grayscale",
				)}
			>
				<RoundDish
					picture={kept ?? found}
					className="aspect-square h-auto w-full drop-shadow-[0_4px_8px_rgb(0_0_0/.1)]"
				/>
				{change.date ? (
					<DaySticker
						weekday={weekdayOf(change.date)}
						state={change.status === "proposed" ? "suggested" : "planned"}
						className="absolute -top-1 -left-1 w-10"
					/>
				) : null}
			</span>
			<span
				className={cn(
					"line-clamp-2 text-balance text-subtitle-strong [overflow-wrap:anywhere]",
					gone ? "text-label-secondary line-through" : "text-label-primary",
				)}
			>
				{change.recipeTitle}
				{meal ? (
					<span className="block font-normal text-label-secondary capitalize">{meal}</span>
				) : null}
			</span>
			<span className="sr-only">
				{subtitle}
				{gone ? ", undone" : ""}
			</span>
		</Tappable>
	)
}

export function Planned(props: { changes: ChatChange[]; runId: string; undone: boolean }) {
	const { changes, ...run } = props
	return (
		<ul
			style={
				{
					"--word": longestWord(...changes.map(({ recipeTitle }) => recipeTitle ?? "")),
				} as CSSProperties
			}
			className={cn(
				// As many side by side as leave room for the longest word under them.
				"grid grid-cols-[repeat(auto-fill,minmax(min(100%,max(6rem,calc(var(--word)*0.56*var(--text-subtitle-strong)))),1fr))] gap-x-md gap-y-lg pt-md pb-xs",
				useEntrance(),
			)}
		>
			{changes.map((change) => (
				<li key={change.id}>
					<Plate change={change} {...run} />
				</li>
			))}
		</ul>
	)
}
