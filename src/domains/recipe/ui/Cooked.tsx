// The household's memory of a recipe, at the end of its page (native RecipeBody.historySection): how
// often it was cooked and when last, who liked it, and what was said each time.
import { Icon, type IconName } from "@/design-system/icons/Icon"
import type { CookLogEvent, Recipe } from "../data"
import { householdLine } from "../rules"
import { HEADING } from "./look"

const SENTIMENT = {
	up: { icon: "thumbsUp", ink: "text-status-success", word: "Liked" },
	down: { icon: "thumbsDown", ink: "text-status-error", word: "Didn't like" },
} satisfies Partial<
	Record<CookLogEvent["sentiment"], { icon: IconName; ink: string; word: string }>
>

const shortDate = new Intl.DateTimeFormat("en", { month: "short", day: "numeric" })

function Votes({ up, down }: { up: number; down: number }) {
	return (
		<p aria-hidden className="flex gap-sm text-subtitle-strong tabular">
			{up > 0 ? (
				<span className="flex items-center gap-xs text-affirmative-ink">
					<Icon name="thumbsUp" active />
					{up}
				</span>
			) : null}
			{down > 0 ? (
				<span className="flex items-center gap-xs text-status-error">
					<Icon name="thumbsDown" active />
					{down}
				</span>
			) : null}
		</p>
	)
}

function Entry({ event }: { event: CookLogEvent }) {
	const sentiment = event.sentiment === "none" ? undefined : SENTIMENT[event.sentiment]
	return (
		<li className="flex items-start gap-md py-sm [&+&]:border-t-(length:--hairline) [&+&]:border-divider">
			<span className="flex min-w-0 flex-1 flex-col">
				<span className="text-subtitle text-label-primary">
					{event.occurredAt === undefined ? "Cooked" : shortDate.format(event.occurredAt)}
				</span>
				{event.note ? (
					<span className="text-subtitle text-label-secondary">{event.note}</span>
				) : null}
			</span>
			{sentiment ? (
				<Icon name={sentiment.icon} active label={sentiment.word} className={sentiment.ink} />
			) : null}
		</li>
	)
}

export function Cooked(props: { recipe: Recipe; events: readonly CookLogEvent[]; now: number }) {
	const line = householdLine(props.recipe, props.now)
	if (!line) return null
	return (
		<section aria-labelledby="read-cooked" className="flex flex-col gap-xs">
			<div className="flex flex-wrap items-center justify-between gap-x-sm">
				<h2 id="read-cooked" className={HEADING}>
					{line.timesMade === 0 ? "Not cooked yet" : `Cooked ${line.times}`}
				</h2>
				<p className="sr-only">{line.spoken}</p>
				<Votes up={line.up} down={line.down} />
			</div>
			{line.when ? (
				<p aria-hidden className="text-subtitle text-label-secondary">
					Last time {line.when}
				</p>
			) : null}
			{props.events.length > 0 ? (
				<ul aria-label="History" className="flex flex-col pt-xs">
					{props.events.map((event) => (
						<Entry key={event.id} event={event} />
					))}
				</ul>
			) : null}
		</section>
	)
}
