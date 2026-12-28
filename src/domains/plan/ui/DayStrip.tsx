// The coming evenings as stickers, one for each day (DaySticker): what is planned, suggested, still open
// and cooked, at a glance, and the way to each evening. Beside the list one is always chosen: it stands
// up a little, over a dot. On a phone each opens its evening as a sheet.
import "./table.css"
import { useState } from "react"
import { cn } from "@/design-system/cn"
import { DaySticker } from "@/design-system/components/DaySticker"
import { type Day, dayLabel, weekdayOf } from "@/lib/days"
import type { Evening } from "../evenings"
import { usePlanHost } from "./context"

const TELLS = { suggested: ", suggested", cooked: ", cooked", planned: "", empty: "" } as const

function DayButton({ evening, on, onPress }: { evening: Evening; on?: boolean; onPress(): void }) {
	const { today } = usePlanHost()
	const { day, state, meal } = evening
	// Kept while it is on screen, a suggestion's sticker is pressed on; the ones already there lie still.
	const [first] = useState(state)
	const stuck = first === "suggested" && state === "planned"
	return (
		<button
			type="button"
			aria-label={`${dayLabel(day, today)}: ${meal ? meal.title : "nothing planned"}${TELLS[state]}`}
			aria-pressed={on}
			onClick={onPress}
			className={cn(
				"group/day relative min-w-0 max-w-17 flex-1 cursor-pointer rounded-chip pt-1 pb-2.5 outline-offset-2",
				"after:absolute after:bottom-0 after:left-1/2 after:size-1.25 after:-translate-x-1/2 after:rounded-full after:bg-label-primary after:opacity-0 after:transition-opacity after:duration-(--dur-color) aria-pressed:after:opacity-100",
			)}
		>
			<span
				className={cn(
					"block origin-[50%_60%] transition-[translate,rotate,scale] duration-(--dur-snappy-expand) ease-snappy motion-reduce:transition-none",
					"pointer-fine:group-hover/day:-translate-y-0.75 pointer-fine:group-hover/day:scale-105 group-active/day:scale-95",
					"group-aria-pressed/day:-translate-y-1.25! group-aria-pressed/day:scale-114! group-aria-pressed/day:-rotate-5",
				)}
			>
				<span data-stuck={stuck || undefined} className="block">
					<DaySticker weekday={weekdayOf(day)} state={state} className="w-full" />
				</span>
			</span>
		</button>
	)
}

export function DayStrip({
	evenings,
	chosen,
	onChoose,
	className,
}: {
	evenings: Evening[]
	/** The evening that is on the table beside the list; none on a phone. */
	chosen?: Day
	onChoose(day: Day): void
	className?: string
}) {
	return (
		<fieldset
			aria-label="The coming evenings"
			className={cn("flex w-full min-w-0 justify-between gap-[clamp(2px,1%,8px)]", className)}
		>
			{evenings.map((evening) => (
				<DayButton
					key={evening.day}
					evening={evening}
					on={chosen === undefined ? undefined : chosen === evening.day}
					onPress={() => onChoose(evening.day)}
				/>
			))}
		</fieldset>
	)
}
