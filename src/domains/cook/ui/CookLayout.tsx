// Where Cook's pieces sit. Phone: the wheel fills the screen under the chrome, the stack floats at
// the bottom, ☰ opens Steps | Ingredients. Desktop: a top row and progress, the wheel in a 720 px
// column with the stack under it, and the ingredients as a 340 px rail from 1100 px, as a side
// sheet (I) below that.
import { type ReactNode, type RefObject, useLayoutEffect, useRef, useState } from "react"
import { cn } from "@/design-system/cn"
import type { UnitsLens } from "@/domains/measure"
import type { CookState } from "../machine"
import { type ChromeProps, DesktopTop, PhoneTop } from "./CookChrome"
import { IngredientsSideSheet, StepsSheet } from "./CookSheets"
import { CookStack } from "./CookStack"
import { CookWheel } from "./CookWheel"
import { IngredientsPanel, type IngredientsPanelProps } from "./IngredientsPanel"
import { linkedIndices } from "./ingredients"
import { RAIL, useMatches } from "./media"
import type { TimerDockProps } from "./TimerDock"
import type { CookViewProps } from "./types"
import type { MoveOrigin } from "./useWheel"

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
}

export function CookLayout(props: CookLayoutProps) {
	const { recipe, state, desktop, lens, servings, lastNote, queue } = props
	const stackRef = useRef<HTMLDivElement>(null)
	const scale = servings && recipe.servings ? servings / recipe.servings : 1
	const parts: Parts = {
		stackRef,
		panel: { recipe, lens, scale, servings: servings ?? recipe.servings, lastNote },
		chrome: {
			title: recipe.title,
			step: state.step,
			count: recipe.steps.length,
			queue,
			onClose: props.onClose,
		},
		wheel: (bottom) => (
			<CookWheel
				recipe={recipe}
				step={state.step}
				onStep={props.onStep}
				onSelect={props.onSelect}
				chromeBottom={bottom}
				stackRef={stackRef}
				origin={props.origin}
				reduced={props.reduced}
				lens={lens}
				scale={scale}
			/>
		),
		stack: (
			<CookStack
				stackRef={stackRef}
				dock={state.phase === "handoff" ? undefined : props.dock}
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

interface Parts {
	stackRef: RefObject<HTMLDivElement | null>
	panel: IngredientsPanelProps
	chrome: ChromeProps
	wheel: (chromeBottom: number | undefined) => ReactNode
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
	const linked = linkedIndices(recipe, state.step)
	return (
		<div
			className={cn(
				"absolute inset-0 grid grid-rows-[56px_auto_minmax(0,1fr)]",
				rail ? "grid-cols-[minmax(0,1fr)_340px]" : "grid-cols-1",
			)}
		>
			<DesktopTop {...chrome} rail={rail} railOpen={sheet} onIngredients={() => onSheet(!sheet)} />
			<main className="relative col-start-1 row-start-3 min-h-0">
				{wheel(undefined)}
				{stack}
			</main>
			{rail ? (
				<aside
					aria-label="Ingredients"
					className="no-scrollbar col-start-2 row-start-3 overflow-y-auto border-separator border-l-(length:--hairline) bg-surface px-xl pt-xl pb-10"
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
