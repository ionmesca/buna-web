// Below the steps (native RecipeBody.detailsSection / historySection): the Nutrition row that opens
// the per-serving facts (a drawer on the phone, a dialog on the desktop), and the household's
// History of this recipe.
import type { ComponentProps, ReactElement } from "react"
import { Icon, type IconName } from "@/design-system/icons/Icon"
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@/design-system/primitives/dialog"
import {
	Drawer,
	DrawerContent,
	DrawerDescription,
	DrawerFooter,
	DrawerHeader,
	DrawerTitle,
	DrawerTrigger,
} from "@/design-system/primitives/drawer"
import type { CookLogEvent, Recipe } from "../data"
import { nutritionSummary } from "../rules"
import { FactTable } from "./FactTable"

function NutritionPanel({
	summary,
}: {
	summary: NonNullable<ReturnType<typeof nutritionSummary>>
}) {
	return (
		<div className="flex flex-col gap-lg">
			<FactTable rows={summary.rows} caption="Nutrition per serving" />
			{summary.caption ? (
				<p className="text-caption text-label-secondary">{summary.caption}</p>
			) : null}
		</div>
	)
}

// A Base UI trigger renders through this element and passes its handlers, ref and aria, so it
// spreads them.
function NutritionRowButton({ line, ...props }: { line: string } & ComponentProps<"button">) {
	return (
		<button
			{...props}
			type="button"
			className="-mx-sm flex w-[calc(100%+var(--spacing-sm)*2)] cursor-pointer items-center gap-sm rounded-row px-sm py-md text-left [@media(hover:hover)]:hover:bg-fill-hover active:bg-muted"
		>
			<span className="flex-1 text-row-title text-label-primary">Nutrition</span>
			<span className="truncate text-subtitle text-label-secondary">{line}</span>
			<span className="text-label-secondary">
				<Icon name="chevronRight" />
			</span>
		</button>
	)
}

export function Nutrition({ recipe, desktop }: { recipe: Recipe; desktop: boolean }) {
	const summary = nutritionSummary(recipe.nutrition)
	if (!summary) return null
	const trigger: ReactElement = <NutritionRowButton line={summary.line} />
	if (desktop)
		return (
			<Dialog>
				<DialogTrigger render={trigger} />
				<DialogContent className="max-w-md">
					<DialogHeader>
						<DialogTitle>Nutrition</DialogTitle>
						<DialogDescription>Per serving</DialogDescription>
					</DialogHeader>
					<NutritionPanel summary={summary} />
				</DialogContent>
			</Dialog>
		)
	return (
		<Drawer>
			<DrawerTrigger render={trigger} />
			<DrawerContent>
				<DrawerHeader>
					<DrawerTitle>Nutrition</DrawerTitle>
					<DrawerDescription>Per serving</DrawerDescription>
				</DrawerHeader>
				<NutritionPanel summary={summary} />
				<DrawerFooter />
			</DrawerContent>
		</Drawer>
	)
}

const SENTIMENT: Record<CookLogEvent["sentiment"], { icon: IconName; ink: string; word: string }> =
	{
		up: { icon: "thumbsUp", ink: "text-status-success", word: "Liked" },
		down: { icon: "thumbsDown", ink: "text-status-error", word: "Didn't like" },
		none: { icon: "circle", ink: "text-label-secondary", word: "Cooked" },
	}

const shortDate = new Intl.DateTimeFormat("en", { month: "short", day: "numeric" })

export function History({ events }: { events: readonly CookLogEvent[] }) {
	return (
		<section aria-labelledby="read-history" className="flex flex-col gap-md">
			<h2 id="read-history" className="text-row-title text-label-primary">
				History
			</h2>
			{events.length === 0 ? (
				<p className="text-subtitle text-label-secondary">No cooks logged yet.</p>
			) : (
				<ul className="flex flex-col gap-lg">
					{events.map((event) => {
						const sentiment = SENTIMENT[event.sentiment]
						return (
							<li key={event.id} className="flex items-start gap-md">
								<span className={`grid w-5 place-items-center pt-[2px] ${sentiment.ink}`}>
									<Icon
										name={sentiment.icon}
										active={event.sentiment !== "none"}
										label={sentiment.word}
									/>
								</span>
								<span className="flex min-w-0 flex-col gap-[2px]">
									<span className="text-subtitle-strong text-label-primary">
										{event.occurredAt === undefined ? "Cooked" : shortDate.format(event.occurredAt)}
									</span>
									{event.note ? (
										<span className="text-subtitle text-label-secondary">{event.note}</span>
									) : null}
								</span>
							</li>
						)
					})}
				</ul>
			)}
		</section>
	)
}
