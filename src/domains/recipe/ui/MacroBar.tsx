// How a serving's calories split between protein, carbs and fat, with the grams of each. It opens the
// whole nutrition table, and says so in words when the split is not known. A recipe nobody worked
// anything out for shows nothing.
import type { ComponentProps } from "react"
import { cn } from "@/design-system/cn"
import { Icon } from "@/design-system/icons/Icon"
import {
	Drawer,
	DrawerContent,
	DrawerDescription,
	DrawerHeader,
	DrawerTitle,
	DrawerTrigger,
} from "@/design-system/primitives/drawer"
import type { Recipe } from "../data"
import { macros, nutritionSummary } from "../rules"
import { FactTable } from "./FactTable"

const COLOUR = {
	Protein: "bg-macro-protein",
	Carbs: "bg-macro-carbs",
	Fat: "bg-macro-fat",
} as const

type Parts = ReturnType<typeof macros>

// The drawer's trigger renders through it and passes its handlers, ref and aria.
function Split({ parts, ...props }: { parts: Parts } & ComponentProps<"button">) {
	return (
		<button
			{...props}
			type="button"
			className="press-row -mx-sm flex min-h-(--touch-target) w-[calc(100%+var(--spacing-sm)*2)] flex-col justify-center gap-sm rounded-row p-sm text-left"
		>
			{parts.length === 3 ? (
				<span aria-hidden className="flex h-2 w-full gap-[3px]">
					{parts.map(({ name, kcal }) => (
						<span
							key={name}
							className={cn("min-w-1.5 first:rounded-l-full last:rounded-r-full", COLOUR[name])}
							style={{ flex: kcal }}
						/>
					))}
				</span>
			) : null}
			<span className="flex w-full items-center gap-sm text-subtitle text-label-primary">
				<span className="flex flex-1 flex-wrap gap-x-lg gap-y-xs max-[389px]:gap-x-md">
					{parts.length === 0 ? "Nutrition" : null}
					{parts.map(({ name, text }) => (
						<span key={name} className="inline-flex items-center gap-1.5 whitespace-nowrap">
							<span aria-hidden className={cn("size-2 rounded-full", COLOUR[name])} />
							{name} <span className="font-semibold tabular">{text}</span>
						</span>
					))}
				</span>
				<span className="shrink-0 text-label-secondary max-[699px]:sr-only">
					<span className="sr-only">, </span>per serving
				</span>
				<span className="sr-only">. All nutrition</span>
				<span className="text-label-secondary">
					<Icon name="chevronRight" />
				</span>
			</span>
		</button>
	)
}

export function MacroBar({ nutrition }: { nutrition: Recipe["nutrition"] }) {
	const summary = nutritionSummary(nutrition)
	const parts = macros(nutrition)
	if (!summary) return null
	return (
		<Drawer>
			<DrawerTrigger render={<Split parts={parts} />} />
			<DrawerContent size="narrow">
				<DrawerHeader>
					<DrawerTitle>Nutrition</DrawerTitle>
					<DrawerDescription>Per serving</DrawerDescription>
				</DrawerHeader>
				<div className="flex flex-col gap-lg">
					<FactTable rows={summary.rows} caption="Nutrition per serving" />
					{summary.caption ? (
						<p className="text-caption text-label-secondary">{summary.caption}</p>
					) : null}
				</div>
			</DrawerContent>
		</Drawer>
	)
}
