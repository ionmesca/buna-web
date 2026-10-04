// The wheel of steps with its two scrims (recipe-proto v1 .ck-wheel, .ck-topscrim, .ck-bscrim):
// the top one is opaque behind the chrome and fades out above the reading line, so no line of text
// is half covered at rest; the bottom one is opaque behind the dock and Next, then fades over 56 px.
import type { RefObject } from "react"
import type { CookRecipe } from "@/backend/schemas/cook"
import { cn } from "@/design-system/cn"
import type { UnitsLens } from "@/domains/measure"
import { stepChips } from "./ingredients"
import { StepCard } from "./StepCard"
import { type MoveOrigin, useWheel } from "./useWheel"

export interface CookWheelProps {
	recipe: CookRecipe
	step: number
	onStep: (step: number) => void
	/** A dim card tapped: the wheel scrolls it to the reading line. */
	onSelect: (step: number) => void
	chromeBottom: number | undefined
	stackRef: RefObject<HTMLElement | null>
	origin: RefObject<MoveOrigin>
	reduced: boolean
	lens: UnitsLens
	scale: number
}

const FADE_DOWN =
	"linear-gradient(var(--color-background) 0, var(--color-background) calc(100% - 24px), color-mix(in srgb, var(--color-background) 84.4%, transparent) calc(100% - 18px), color-mix(in srgb, var(--color-background) 50%, transparent) calc(100% - 12px), color-mix(in srgb, var(--color-background) 15.6%, transparent) calc(100% - 6px), transparent 100%)"
const FADE_UP =
	"linear-gradient(to bottom, transparent 0, color-mix(in srgb, var(--color-background) 15.6%, transparent) 14px, color-mix(in srgb, var(--color-background) 50%, transparent) 28px, color-mix(in srgb, var(--color-background) 84.4%, transparent) 42px, var(--color-background) 56px)"

export function CookWheel(props: CookWheelProps) {
	const { recipe, step, onSelect, chromeBottom, lens, scale } = props
	const count = recipe.steps.length
	const { wheelRef, cardRef, geometry, onScroll, release } = useWheel({ ...props, count })
	const desktop = chromeBottom === undefined
	return (
		<>
			<div
				ref={wheelRef}
				onScroll={onScroll}
				onWheel={release}
				onTouchStart={release}
				onPointerDown={release}
				className={cn(
					"no-scrollbar absolute inset-0 z-[1] overflow-x-hidden overflow-y-auto overscroll-contain [overflow-anchor:none]",
					desktop ? "px-xxl" : "px-xl",
				)}
			>
				<ol
					aria-label="Steps"
					className={cn("flex flex-col gap-sm", desktop && "mx-auto max-w-[720px]")}
					style={{ paddingTop: geometry.paddingTop, paddingBottom: geometry.paddingBottom }}
				>
					{recipe.steps.map((s, i) => (
						<StepCard
							// biome-ignore lint/suspicious/noArrayIndexKey: steps are addressed by position
							key={i}
							step={s}
							index={i}
							current={i === step}
							chips={stepChips(recipe, i, lens, scale)}
							onSelect={onSelect}
							cardRef={cardRef(i)}
						/>
					))}
				</ol>
			</div>
			<div
				aria-hidden
				className="pointer-events-none absolute inset-x-0 top-0 z-[4]"
				style={
					desktop
						? {
								height: 40,
								backgroundImage: "linear-gradient(var(--color-background), transparent)",
							}
						: { height: (chromeBottom ?? 0) + 28, backgroundImage: FADE_DOWN }
				}
			/>
			<div
				aria-hidden
				className="pointer-events-none absolute inset-x-0 bottom-0 z-[6]"
				style={{ height: geometry.bottomScrim, backgroundImage: FADE_UP }}
			/>
		</>
	)
}
