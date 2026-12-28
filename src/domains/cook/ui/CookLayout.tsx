// Where Cook's pieces sit. Phone: the wheel fills the screen under the chrome, the timers and Next float at
// the bottom, "Step 2 of 5" opens Steps | Ingredients. Desktop: in the page's card, a top row, progress
// and the next dish; the wheel with the ingredients at its right, where the card has the width for both
// (else a side sheet, I); under them the timers, Back and Next.
import { type ReactNode, type RefObject, useEffect, useLayoutEffect, useRef, useState } from "react"
import type { UnitsLens } from "@/domains/measure"
import type { CookState } from "../machine"
import { type ChromeProps, DesktopTop, PhoneTop } from "./CookChrome"
import { IngredientsSideSheet, StepsSheet } from "./CookSheets"
import { CookStack } from "./CookStack"
import { CookWheel } from "./CookWheel"
import { IngredientsPanel, type IngredientsPanelProps } from "./IngredientsPanel"
import { linkedIndices } from "./ingredients"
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
	onBack: () => void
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
			onPutDown: props.onClose,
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
				first={state.step === 0}
				last={state.step >= recipe.steps.length - 1}
				finishLabel={props.finishLabel}
				finishing={props.finishing}
				desktop={desktop}
				instant={props.byKey}
				onNext={props.onNext}
				onBack={props.onBack}
				onFinish={props.onFinish}
			/>
		),
	}
	return desktop ? <DesktopCook {...props} {...parts} /> : <PhoneCook {...props} {...parts} />
}

/** A card this wide holds the ingredients beside the steps, in px. */
const TWO_COLUMNS = 860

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
	const chromeBottom = useMeasured(chromeRef, (el) => Math.round(el.getBoundingClientRect().bottom))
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
	const card = useRef<HTMLDivElement>(null)
	const rail = (useMeasured(card, (el) => el.clientWidth) ?? 0) >= TWO_COLUMNS
	const linked = linkedIndices(recipe, state.step)
	// Beside the steps already: nothing to open, now or when the window gets narrower.
	useEffect(() => {
		if (rail && sheet) onSheet(false)
	}, [rail, sheet, onSheet])
	return (
		<div ref={card} className="absolute inset-0 flex flex-col">
			<DesktopTop {...chrome} rail={rail} sheet={sheet} onIngredients={() => onSheet(!sheet)} />
			<div className="flex min-h-0 flex-1">
				<div className="relative min-w-0 flex-1">{wheel(0)}</div>
				{rail ? (
					<aside
						aria-label="Ingredients"
						data-scrolls=""
						// biome-ignore lint/a11y/noNoninteractiveTabindex: a scroller must be reachable to be scrolled by key
						tabIndex={0}
						className="no-scrollbar w-78 shrink-0 overflow-y-auto -outline-offset-2 border-separator border-l-(length:--hairline) px-lg pt-lg pb-xxl"
					>
						<h2 className="text-subtitle-strong text-label-primary">Ingredients</h2>
						<IngredientsPanel {...panel} linked={linked} />
					</aside>
				) : null}
			</div>
			{stack}
			{rail ? null : (
				<IngredientsSideSheet {...panel} linked={linked} open={sheet} onOpenChange={onSheet} />
			)}
		</div>
	)
}

/** Something about an element that follows its size; null until it has been laid out. */
function useMeasured(ref: RefObject<HTMLElement | null>, read: (el: HTMLElement) => number) {
	const [measured, setMeasured] = useState<number | null>(null)
	const reads = useRef(read)
	useLayoutEffect(() => {
		const el = ref.current
		if (!el) return
		const measure = () => setMeasured(reads.current(el))
		measure()
		const observer = new ResizeObserver(measure)
		observer.observe(el)
		return () => observer.disconnect()
	}, [ref])
	return measured
}
