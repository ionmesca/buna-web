// "What's for dinner tonight?": one dish in the middle, the next ones a swipe away, and one button that puts it
// on its evening. An empty Plan has nothing else on it; later it stands small under the last planned day, in
// the card beside the list and in an open evening's sheet. The last place is for a dish of their own.
import { type ReactNode, useRef } from "react"
import { useRunAction } from "@/actions"
import { useAssistant } from "@/backend"
import { cn } from "@/design-system/cn"
import { settleMs } from "@/design-system/motion"
import { Button } from "@/design-system/primitives/button"
import { type Day, relativeDay } from "@/lib/days"
import { formatDuration } from "@/lib/duration"
import type { OfferedDish } from "../../offer"
import { type Offer, useOffer } from "../../use-offer"
import { usePlanHost } from "../context"
import { PlanAhead } from "../PlanAhead"
import { useAsking } from "./asking"
import { land, liftOff, rowPicture, toTheAsk } from "./flight"
import { Arrow, Wheel, type WheelHandle, WheelOnItsWay, type WheelSize } from "./Wheel"

const evening = (day: Day, today: Day) => {
	const name = relativeDay(day, today)
	return name === "Today" ? "tonight" : name === "Tomorrow" ? "tomorrow" : `on ${name}`
}

/** What the last place leads to: a new recipe, or, for a household with enough of its own, one of those. */
function useElse(offer: Offer | undefined, day: Day) {
	const host = usePlanHost()
	const assistant = useAssistant()
	const imports = useRunAction("open_import")
	const full = offer?.dishes.length !== 0 && offer?.dishes.every((dish) => dish.recipeId)
	if (assistant && !full)
		return {
			name: "One of your own",
			facts: "From a link or a photo",
			act: "Add a recipe",
			go: () => void imports.run({}),
		}
	return {
		name: "Another one",
		facts: "From your library",
		act: "Pick a dinner",
		go: () => host.openAddMeal({ date: day, mealType: "dinner" }),
	}
}

const factsOf = ({ minutes, loved }: OfferedDish) =>
	[minutes ? formatDuration(minutes) : null, loved ? "you loved it" : null]
		.filter(Boolean)
		.join(" · ")

/** `warning` keeps its room also under a dish it is not for (`warns`), so that nothing moves between them. */
function Named(props: { name: string; facts: string; warning: string; warns: boolean }) {
	const { name, facts, warning, warns } = props
	return (
		<>
			<p className="dinner-named flex flex-col items-center gap-0.5">
				<span className="line-clamp-2 px-sm text-balance text-section text-label-primary [overflow-wrap:anywhere]">
					{name}
				</span>
				<span className="text-subtitle text-label-secondary">{facts}</span>
			</p>
			{warning ? (
				<p className={cn("text-subtitle text-warning-ink", !warns && "invisible")}>{warning}</p>
			) : null}
		</>
	)
}

/** Puts the dish on its evening; its picture goes there with it, where the list can be seen. */
function useServe(day: Day, offer: Offer | undefined, size: WheelSize) {
	const host = usePlanHost()
	const { fill, light, press } = useAsking()
	const wheel = useRef<WheelHandle>(null)
	const serving = useRef(false)
	const serve = async (dish: OfferedDish) => {
		if (!offer || serving.current || press.held()) return
		serving.current = true
		const seen = size !== "card" || host.eveningBeside
		const lifted = seen ? liftOff(wheel.current?.middle()) : null
		fill(day)
		const result = await host.run(...offer.planning(dish, day))
		serving.current = false
		if (!result.ok) return
		toTheAsk(day, settleMs("snappy-expand"))
		light(day)
		land(lifted, rowPicture(day, dish.title))
	}
	return { wheel, serve }
}

/** From this many before the first they come in, on a page that has nothing else. */
const ARRIVE = 2.6

function Middle({
	onStep,
	way,
	waits,
	alone,
	children,
}: {
	onStep(by: 1 | -1): void
	way: number
	waits: boolean
	/** The last place is the only one. */
	alone: boolean
	children: ReactNode
}) {
	return (
		<div
			className={cn(
				"flex items-start justify-center gap-md px-xl desktop:gap-xl",
				waits && "invisible",
			)}
		>
			<Arrow way={-1} alone={alone} onPress={() => onStep(-1)} />
			<div
				aria-live="polite"
				data-way={way || undefined}
				style={{ "--way": way } as React.CSSProperties}
				className="w-72 min-w-0 text-center"
			>
				{children}
			</div>
			<Arrow way={1} alone={alone} onPress={() => onStep(1)} />
		</div>
	)
}

export function DinnerAsk({ day, size }: { day: Day; size: WheelSize }) {
	const { today } = usePlanHost()
	const { plate, spot, setSpot, next, filled, press } = useAsking()
	const offer = useOffer(plate, day)
	const { wheel, serve } = useServe(day, offer, size)
	const other = useElse(offer, day)
	const dishes = offer?.dishes ?? []
	// One that has gone to its evening leaves its place to the next.
	const kept = dishes.findIndex((dish) => dish.key === spot.key)
	const at = kept < 0 ? Math.min(spot.index, dishes.length) : kept
	const dish = dishes[at]
	const when = evening(day, today)
	const warning = offer?.unchecked.length ? `Check yourself: ${offer.unchecked.join(", ")}` : ""
	const have = `Have it ${when}`
	return (
		<div
			data-testid="dinner-ask"
			aria-busy={!offer}
			className="flex w-full flex-1 flex-col justify-center gap-sm"
		>
			{size === "page" ? (
				<h2 className="text-balance px-sm text-center text-display text-label-primary">
					{`What's for dinner ${when}?`}
				</h2>
			) : null}
			{offer ? (
				<Wheel
					ref={wheel}
					dishes={dishes}
					at={at}
					from={filled ? 1 : size === "page" && !spot.key ? ARRIVE : 0}
					onAt={(index, way) => setSpot({ key: dishes[index]?.key, index, way })}
					size={size}
				/>
			) : (
				<WheelOnItsWay size={size} />
			)}
			<Middle
				waits={!offer}
				alone={dishes.length === 0}
				way={spot.way ?? 0}
				onStep={(by) => wheel.current?.step(by)}
			>
				<Named
					key={dish?.key ?? "other"}
					name={dish?.title ?? other.name}
					facts={dish ? factsOf(dish) : other.facts}
					warning={warning}
					warns={Boolean(dish && !dish.recipeId)}
				/>
			</Middle>
			<div className="flex flex-col items-center gap-xs px-xl pt-md desktop:flex-row desktop:justify-center desktop:gap-sm">
				<Button
					data-ask=""
					variant={size === "list" && next !== "ask" ? "ordinary" : "affirmative"}
					onClick={() => (dish ? void serve(dish) : other.go())}
					onKeyDown={press.onKeyDown}
					className={cn(
						"min-h-14.5 w-full px-xl desktop:min-h-11 desktop:w-auto",
						!offer && "invisible",
					)}
				>
					{/* As wide as the longer of the two things it says. */}
					<span className="inline-grid justify-items-center">
						{dish ? have : other.act}
						<span aria-hidden="true" className="invisible h-0">
							{dish ? other.act : have}
						</span>
					</span>
				</Button>
				<PlanAhead rest={size !== "page"} />
			</div>
		</div>
	)
}
