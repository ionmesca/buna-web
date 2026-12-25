// Cook mode (native CookView): the wheel of steps, the timer dock, a live call and Next, the
// chrome, the sheets, the keys, Stop cooking? while a timer runs, and the handoff between dishes.
// Behaviour lives in useCookController; this file only places it.
import { ConfirmDialog } from "@/design-system/components/ConfirmDialog"
import { useCallFace } from "./CallFace"
import { CookLayout } from "./CookLayout"
import { Handoff } from "./Handoff"
import { TimerDock } from "./TimerDock"
import type { CookViewProps } from "./types"
import { useCookController } from "./useCookController"

export function CookView(props: CookViewProps) {
	const { rootRef, keys, session, confirm, requestClose, notYet, layout } = useCookController(props)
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
			className="fixed inset-0 overflow-hidden bg-background text-label-primary outline-none"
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
							<TimerDock {...layout.dock} className="justify-center" />
							{face}
						</>
					}
					onClose={requestClose}
					onStart={() => props.onNextDish(next)}
					onNotYet={notYet}
				/>
			) : null}
			<ConfirmDialog
				{...confirm}
				title="Stop cooking?"
				description="Your timers will stop."
				confirmLabel="Stop cooking"
			/>
		</div>
	)
}
