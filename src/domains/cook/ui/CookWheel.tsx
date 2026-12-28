// The wheel of steps with its two scrims: the top one is opaque behind the chrome and fades out
// above the reading line, so no line of text or chip is half covered at rest; the bottom one is
// opaque behind the dock and Next, then fades over 56 px. The wheel takes keyboard focus, so it can
// be paged and the ring falls on the current step; Cook's own keys work from there too.
import { useLayoutEffect, useMemo } from "react"
import type { CookRecipe } from "@/backend/schemas/cook"
import type { UnitsLens } from "@/domains/measure"
import { MealAllergy } from "@/domains/plan"
import type { MealAddress } from "../rules"
import { stepChips, stepsRead } from "./ingredients"
import { StepCard } from "./StepCard"
import { TOP_FADE, useWheel, type WheelOptions } from "./useWheel"

export interface CookWheelProps extends Omit<WheelOptions, "count"> {
	recipe: CookRecipe
	/** The planned meal it is, whose allergy stands over the first step. */
	meal: MealAddress | undefined
	/** A step to come was tapped: the wheel brings it to the reading line. */
	onSelect: (step: number) => void
	lens: UnitsLens
	scale: number
}

const FADE_DOWN =
	"linear-gradient(var(--color-background) 0, var(--color-background) calc(100% - 24px), color-mix(in srgb, var(--color-background) 84.4%, transparent) calc(100% - 18px), color-mix(in srgb, var(--color-background) 50%, transparent) calc(100% - 12px), color-mix(in srgb, var(--color-background) 15.6%, transparent) calc(100% - 6px), transparent 100%)"
const FADE_UP =
	"linear-gradient(to bottom, transparent 0, color-mix(in srgb, var(--color-background) 15.6%, transparent) 14px, color-mix(in srgb, var(--color-background) 50%, transparent) 28px, color-mix(in srgb, var(--color-background) 84.4%, transparent) 42px, var(--color-background) 56px)"

/**
 * Tells what floats over any page (voice's reply, a toast) how far up the timers and Next reach and
 * how wide the ingredients rail is, so it rests above the one and centres beside the other.
 */
export function useReplyInset(name: "--cook-stack-clear" | "--content-right", px: number) {
	useLayoutEffect(() => {
		const root = document.documentElement.style
		root.setProperty(name, `${px}px`)
		return () => void root.removeProperty(name)
	}, [name, px])
}

export function CookWheel(props: CookWheelProps) {
	const { recipe, meal, step, onSelect, chromeBottom, lens, scale } = props
	const count = recipe.steps.length
	const wheel = useWheel({ ...props, count })
	const { wheelRef, columnRef, cardRef, geometry, clear, onScroll, grab } = wheel
	useReplyInset("--cook-stack-clear", clear)
	const steps = useMemo(() => stepsRead(recipe, lens, scale), [recipe, lens, scale])
	const chips = useMemo(
		() => recipe.steps.map((_, i) => stepChips(recipe, i, lens, scale)),
		[recipe, lens, scale],
	)
	const allergy = useMemo(() => meal && <MealAllergy meal={meal} />, [meal])
	return (
		<>
			<section
				ref={wheelRef}
				aria-label="Steps"
				data-steps=""
				// biome-ignore lint/a11y/noNoninteractiveTabindex: a scroller must be reachable to be scrolled by key
				tabIndex={0}
				onScroll={onScroll}
				onWheel={grab}
				onTouchStart={grab}
				onPointerDown={grab}
				className="group/wheel no-scrollbar absolute inset-0 z-[1] overflow-x-hidden overflow-y-auto overscroll-contain px-xl outline-none [overflow-anchor:none] desktop:px-xxl"
			>
				<ol
					ref={columnRef}
					className="mx-auto flex max-w-[720px] flex-col gap-xl"
					style={{ paddingTop: geometry.paddingTop, paddingBottom: geometry.paddingBottom }}
				>
					{steps.map((s, i) => (
						<StepCard
							// biome-ignore lint/suspicious/noArrayIndexKey: steps are addressed by position
							key={i}
							step={s}
							index={i}
							current={i === step}
							chips={chips[i] ?? []}
							warning={i === 0 ? allergy : undefined}
							onSelect={onSelect}
							cardRef={cardRef}
						/>
					))}
				</ol>
			</section>
			<div
				aria-hidden
				className="pointer-events-none absolute inset-x-0 top-0 z-[4]"
				style={{ height: chromeBottom + TOP_FADE, backgroundImage: FADE_DOWN }}
			/>
			<div
				aria-hidden
				className="pointer-events-none absolute inset-x-0 bottom-0 z-[6]"
				style={{ height: geometry.bottomScrim, backgroundImage: FADE_UP }}
			/>
		</>
	)
}
