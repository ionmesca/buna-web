// Cook mode (recipe-proto v1, native CookView): the wheel of steps, the timer dock and Next, the
// chrome, the sheets, the keys, Stop cooking? while a timer runs, and the handoff between dishes.
// Behaviour lives in useCookController; this file only places it.
import { ConfirmDialog } from "@/design-system/components/ConfirmDialog"
import { CookLayout } from "./CookLayout"
import { Handoff } from "./Handoff"
import { TimerDock } from "./TimerDock"
import type { CookViewProps } from "./types"
import { useCookController } from "./useCookController"

export function CookView(props: CookViewProps) {
	const { rootRef, keys, session, confirm, notYet, layout } = useCookController(props)
	const next = props.queue?.next
	const handoff = session.state.phase === "handoff" && next !== undefined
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
			<div inert={handoff} className="contents">
				<CookLayout {...layout} />
			</div>
			{handoff ? (
				<Handoff
					title={props.recipe.title}
					next={next.title}
					desktop={layout.desktop}
					dock={<TimerDock {...layout.dock} />}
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
