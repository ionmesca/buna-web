// Where Cook's pieces sit. Phone: the wheel fills the screen under the chrome, the stack floats at
// the bottom, ☰ opens Steps | Ingredients. Desktop: a top row, progress and the next dish, the wheel
// in a 720 px column with the stack under it, and the ingredients as a 340 px rail from 1100 px, as a side
// sheet (I) below that.
import { type ReactNode, type RefObject, useLayoutEffect, useRef, useState } from "react"
import { cn } from "@/design-system/cn"
import type { UnitsLens } from "@/domains/measure"
import type { CookState } from "../machine"
import { type ChromeProps, DesktopTop, PhoneTop } from "./CookChrome"
import { IngredientsSideSheet, StepsSheet } from "./CookSheets"
import { CookStack } from "./CookStack"
import { CookWheel, useReplyInset } from "./CookWheel"
import { IngredientsPanel, type IngredientsPanelProps } from "./IngredientsPanel"
import { linkedIndices } from "./ingredients"
import { RAIL, useMatches } from "./media"
import type { TimerDockProps } from "./TimerDock"
import type { CookViewProps } from "./types"
import type { MoveOrigin, Place } from "./useWheel"

export type CookLayoutProps = Omit<CookViewProps, "onClose"> & {
	state: CookState
	lens: UnitsLens
	desktop: boolean
	reduced: boolean
	origin: RefObject<MoveOrigin>
	byKey: boolean
	sheet: boolean
	onSheet: (open: boolean) => void
	onClose: () => void
	onStep: (step: number) => void
	onSelect: (step: number) => void
	onNext: () => void
	onFinish: () => void
	/** The planned dish's cook is being written. */
	finishing: boolean
	finishLabel: string
	dock: TimerDockProps
	/** The call's face, while one is up. */
	voice?: ReactNode
}

export function CookLayout(props: CookLayoutProps) {
	const { recipe, state, desktop, lens, servings, lastNote, queue } = props
	// State, not a ref: the wheel mounts before the stack and must hear of it to measure it.
	const [stack, setStack] = useState<HTMLElement | null>(null)
	const place = useRef<Place | null>(null)
	const scale = servings && recipe.servings ? servings / recipe.servings : 1
	const parts: Parts = {
		panel: { recipe, lens, scale, servings: servings ?? recipe.servings, lastNote },
		chrome: {
			title: recipe.title,
			step: state.step,
			count: recipe.steps.length,
			queue,
			onClose: props.onClose,
		},
		wheel: (chromeBottom) => (
			<CookWheel
				recipe={recipe}
				meal={props.meal}
				step={state.step}
				onStep={props.onStep}
				onSelect={props.onSelect}
				chromeBottom={chromeBottom}
				stack={stack}
				origin={props.origin}
				place={place}
				reduced={props.reduced}
				lens={lens}
				scale={scale}
			/>
		),
		stack: (
			<CookStack
				stackRef={setStack}
				dock={state.phase === "handoff" ? undefined : props.dock}
				voice={props.voice}
				last={state.step >= recipe.steps.length - 1}
				finishLabel={props.finishLabel}
				finishing={props.finishing}
				desktop={desktop}
				instant={props.byKey}
				onNext={props.onNext}
				onFinish={props.onFinish}
			/>
		),
	}
	return desktop ? <DesktopCook {...props} {...parts} /> : <PhoneCook {...props} {...parts} />
}

/** The ingredients beside the wheel, from 1100 px up. */
const RAIL_WIDTH = 340

interface Parts {
	panel: IngredientsPanelProps
	chrome: ChromeProps
	wheel: (chromeBottom: number) => ReactNode
	stack: ReactNode
}

function PhoneCook({
	state,
	sheet,
	onSheet,
	onSelect,
	panel,
	chrome,
	wheel,
	stack,
}: CookLayoutProps & Parts) {
	const chromeRef = useRef<HTMLDivElement>(null)
	const [chromeBottom, setChromeBottom] = useState<number | null>(null)
	useLayoutEffect(() => {
		const el = chromeRef.current
		if (!el) return
		const measure = () => setChromeBottom(Math.round(el.getBoundingClientRect().bottom))
		measure()
		const observer = new ResizeObserver(measure)
		observer.observe(el)
		return () => observer.disconnect()
	}, [])
	return (
		<>
			{chromeBottom === null ? null : wheel(chromeBottom)}
			<PhoneTop {...chrome} chromeRef={chromeRef} onMenu={() => onSheet(true)} />
			{stack}
			<StepsSheet
				{...panel}
				open={sheet}
				onOpenChange={onSheet}
				step={state.step}
				onSelect={onSelect}
			/>
		</>
	)
}

function DesktopCook({
	recipe,
	state,
	sheet,
	onSheet,
	panel,
	chrome,
	wheel,
	stack,
}: CookLayoutProps & Parts) {
	const rail = useMatches(RAIL)
	useReplyInset("--content-right", rail ? RAIL_WIDTH : 0)
	const linked = linkedIndices(recipe, state.step)
	return (
		<div
			className={cn(
				// Beside a phone's camera, held sideways.
				"absolute inset-y-0 right-[env(safe-area-inset-right)] left-[env(safe-area-inset-left)] grid grid-rows-[56px_auto_auto_minmax(0,1fr)]",
				rail ? "grid-cols-[minmax(0,1fr)_var(--content-right)]" : "grid-cols-1",
			)}
		>
			<DesktopTop {...chrome} rail={rail} railOpen={sheet} onIngredients={() => onSheet(!sheet)} />
			<main className="relative col-start-1 row-start-4 min-h-0">
				{wheel(0)}
				{stack}
			</main>
			{rail ? (
				<aside
					aria-label="Ingredients"
					className="no-scrollbar col-start-2 row-span-2 row-start-3 overflow-y-auto border-separator border-l-(length:--hairline) bg-surface px-xl pt-xl pb-10"
				>
					<h2 className="mb-xs text-row-title text-label-primary">Ingredients</h2>
					<IngredientsPanel {...panel} linked={linked} />
				</aside>
			) : (
				<IngredientsSideSheet {...panel} linked={linked} open={sheet} onOpenChange={onSheet} />
			)}
		</div>
	)
}
