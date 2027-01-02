// Where Cook's pieces sit. Phone: the wheel fills the screen under the chrome, the timers and the way on
// float at the bottom, and a question comes up over the step. Desktop: in the page's card, the steps with
// their chrome and foot, and at their right the ingredients of the part that is on, with a field to ask;
// a card too narrow for both asks in a dialog. "3 of 6" opens every step and ingredient on both.
import { type ReactNode, type RefObject, useLayoutEffect, useRef, useState } from "react"
import type { UnitsLens } from "@/domains/measure"
import type { CookState } from "../machine"
import { AskSheet, type CookAskProps } from "./CookAsk"
import { CookTop } from "./CookChrome"
import { CookRail } from "./CookRail"
import { type SheetTab, StepsSheet } from "./CookSheets"
import { CookStack } from "./CookStack"
import { CookWheel } from "./CookWheel"
import type { IngredientsPanelProps } from "./IngredientsPanel"
import { linkedIndices } from "./ingredients"
import type { TimerDockProps } from "./TimerDock"
import type { CookViewProps } from "./types"
import type { CookAsk } from "./useCookAsk"
import type { MoveOrigin, Place } from "./useWheel"

export type CookLayoutProps = Omit<CookViewProps, "onClose"> & {
	state: CookState
	lens: UnitsLens
	desktop: boolean
	reduced: boolean
	origin: RefObject<MoveOrigin>
	byKey: boolean
	/** Steps | Ingredients, on this tab. */
	sheet: SheetTab | null
	onSheet: (tab: SheetTab | null) => void
	ask: CookAsk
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
	const { ask, onSheet, onSelect } = props
	const scale = servings && recipe.servings ? servings / recipe.servings : 1
	const reading = { recipe, lens, scale, servings: servings ?? recipe.servings }
	const panel = { ...reading, lastNote }
	const parts: Parts = {
		panel,
		asking: { ...reading, ask },
		top: (chromeRef) => (
			<CookTop
				chromeRef={chromeRef}
				title={recipe.title}
				step={state.step}
				steps={recipe.steps}
				queue={queue}
				onPutDown={props.onClose}
				onMenu={() => onSheet("steps")}
			/>
		),
		wheel: (chromeBottom) => (
			<CookWheel
				recipe={recipe}
				meal={props.meal}
				step={state.step}
				onStep={props.onStep}
				onSelect={onSelect}
				onAsk={ask.can ? ask.open : undefined}
				onIngredient={ask.open}
				asked={ask.at && ask.at.ingredient === undefined ? ask.at.step : undefined}
				chromeBottom={chromeBottom}
				stack={stack}
				origin={props.origin}
				place={place}
				reduced={props.reduced}
				lens={lens}
				scale={scale}
			/>
		),
		stack: (asks) => (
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
				onAsk={asks && ask.can ? () => ask.open(state.step) : undefined}
				onFinish={props.onFinish}
			/>
		),
	}
	return (
		<>
			{desktop ? <DesktopCook {...props} {...parts} /> : <PhoneCook {...parts} />}
			<StepsSheet
				{...panel}
				sheet={props.sheet}
				onTab={onSheet}
				onClose={() => onSheet(null)}
				step={state.step}
				onSelect={onSelect}
				linked={linkedIndices(recipe, state.step)}
				onOpen={(ingredient) => {
					onSheet(null)
					ask.open(state.step, ingredient)
				}}
			/>
		</>
	)
}

/** A card this wide holds the ingredients beside the steps, in px. */
const TWO_COLUMNS = 900

interface Parts {
	panel: IngredientsPanelProps
	top: (chromeRef?: RefObject<HTMLDivElement | null>) => ReactNode
	wheel: (chromeBottom: number) => ReactNode
	stack: (asks: boolean) => ReactNode
	asking: CookAskProps
}

function PhoneCook({ top, wheel, stack, asking }: Parts) {
	const chromeRef = useRef<HTMLDivElement>(null)
	const chromeBottom = useMeasured(chromeRef, (el) => Math.round(el.getBoundingClientRect().bottom))
	return (
		<>
			{chromeBottom === null ? null : wheel(chromeBottom)}
			{top(chromeRef)}
			{stack(true)}
			<AskSheet {...asking} />
		</>
	)
}

function DesktopCook({ state, panel, top, wheel, stack, asking }: CookLayoutProps & Parts) {
	const card = useRef<HTMLDivElement>(null)
	const rail = (useMeasured(card, (el) => el.clientWidth) ?? 0) >= TWO_COLUMNS
	return (
		<div ref={card} className="absolute inset-0 flex">
			<div className="relative flex min-w-0 flex-1 flex-col">
				{top()}
				<div className="relative min-h-0 flex-1">{wheel(0)}</div>
				{stack(!rail)}
			</div>
			{rail ? (
				<CookRail step={state.step} panel={panel} asking={asking} />
			) : (
				<AskSheet {...asking} />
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
