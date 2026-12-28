// Cook mode (native CookView): the wheel of steps, the timer dock, a live call and Next, the
// chrome, the sheets, the keys, and the handoff between dishes. On a phone it is the screen, on a desktop
// it fills the page's card.
// Behaviour lives in useCookController; this file only places it.
import { cn } from "@/design-system/cn"
import { useCallFace } from "./CallFace"
import { CookLayout } from "./CookLayout"
import { COOK_PLACE } from "./CookStates"
import { Handoff } from "./Handoff"
import { TimerDock } from "./TimerDock"
import type { CookViewProps } from "./types"
import { useCookController } from "./useCookController"

export function CookView(props: CookViewProps) {
	const { rootRef, keys, session, notYet, layout } = useCookController(props)
	const face = useCallFace()
	const { queue } = props
	const next = session.state.phase === "handoff" ? queue?.next : undefined
	return (
		// biome-ignore lint/a11y/noStaticElementInteractions: Cook's keys belong to its surface, never the window
		<div
			ref={rootRef}
			tabIndex={-1}
			onKeyDown={keys.onKeyDown}
			onKeyUp={keys.onKeyUp}
			className={cn(COOK_PLACE, "overflow-hidden outline-none")}
		>
			<p aria-live="polite" className="sr-only">
				{session.announcement}
			</p>
			{/* Between dishes the step underneath is covered: out of reach of keys and readers too. */}
			<div inert={next !== undefined} className="contents">
				<CookLayout {...layout} voice={next ? undefined : face} />
			</div>
			{queue && next ? (
				<Handoff
					title={props.recipe.title}
					next={next}
					queue={queue}
					desktop={layout.desktop}
					dock={
						<>
							<TimerDock {...layout.dock} />
							{face}
						</>
					}
					onPutDown={layout.onClose}
					onStart={() => props.onNextDish(next)}
					onNotYet={notYet}
				/>
			) : null}
		</div>
	)
}
