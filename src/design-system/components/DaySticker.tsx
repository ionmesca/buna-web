// A day of the week as a sticker of the b, each day in its own colour (ADR 2026-12-27-one-system). How
// it lies says what the evening holds: a planned one is a whole sticker with its white cut edge, a
// suggested one is pale, an empty one is only the b's place on the page, and a cooked one is ticked.
// Without `state` it is a plain sticker with no name, to hold a print. Decorative: the button around it
// says the day and the meal.
import { useId } from "react"
import { BUNA_B } from "../art/buna-mark.art"
import { DAY_NAMES } from "../art/day-names.art"
import { cn } from "../cn"

export type DayState = "empty" | "suggested" | "planned" | "cooked"

export interface DayStickerProps {
	/** The day of the week, Sunday 0 to Saturday 6, as `Date` counts them. */
	weekday: number
	state?: DayState
	className?: string
}

/** Room around the b for the white edge and its shadow, in the b's own units. */
const VIEW = "-86 -106 166 178"
/** The tick, where the name stands. */
const TICK = "M-15 2 1 18 31-15"

export function DaySticker({ weekday, state, className }: DayStickerProps) {
	const day = DAY_NAMES[weekday] ?? DAY_NAMES[0]
	const sheen = useId()
	const whole = state === undefined || state === "planned" || state === "cooked"
	return (
		<svg
			viewBox={VIEW}
			data-state={state}
			className={cn(
				"block overflow-visible",
				whole &&
					"filter-[drop-shadow(0_1px_1px_rgb(0_0_0/.2))_drop-shadow(0_3px_5px_rgb(0_0_0/.12))]",
				className,
			)}
			style={{ color: `var(--color-day-${day.name})` }}
			aria-hidden="true"
			focusable="false"
		>
			{whole ? (
				<path
					d={BUNA_B.path}
					className="fill-sticker-edge stroke-sticker-edge"
					strokeWidth={22}
					strokeLinejoin="round"
				/>
			) : null}
			<path
				d={BUNA_B.path}
				className={cn(
					"transition-[fill] duration-(--dur-color)",
					whole && "fill-current",
					state === "suggested" && "fill-[color-mix(in_srgb,currentcolor_30%,var(--color-card))]",
					state === "empty" && "fill-muted",
				)}
			/>
			{whole ? (
				<>
					<linearGradient id={sheen} x1="0" y1="0" x2=".8" y2="1">
						<stop stopColor="white" stopOpacity=".22" />
						<stop offset=".5" stopColor="white" stopOpacity="0" />
						<stop offset="1" stopColor="black" stopOpacity=".07" />
					</linearGradient>
					<path d={BUNA_B.path} fill={`url(#${sheen})`} />
				</>
			) : null}
			{state === "cooked" ? (
				<path
					d={TICK}
					fill="none"
					className={weekday === 0 ? "stroke-day-ink-on-deep" : "stroke-day-ink"}
					strokeWidth={13}
					strokeLinecap="round"
					strokeLinejoin="round"
				/>
			) : state ? (
				<path
					d={day.path}
					className={cn(
						state === "empty" && "fill-label-secondary",
						state === "suggested" && "fill-label-primary",
						state === "planned" && (weekday === 0 ? "fill-day-ink-on-deep" : "fill-day-ink"),
					)}
				/>
			) : null}
		</svg>
	)
}
