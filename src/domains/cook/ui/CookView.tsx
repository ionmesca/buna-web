// Cook mode (recipe-proto v1, native CookView): the wheel of steps, the timer dock and Next, the
// chrome, the sheets, the keys, Stop cooking? while a timer runs, and the handoff between dishes.
// Behaviour lives in useCookController; this file only places it.
import { ConfirmDialog } from "@/design-system/components/ConfirmDialog"
import { CookLayout } from "./CookLayout"
import { Handoff } from "./Handoff"
import type { CookViewProps } from "./types"
import { useCookController } from "./useCookController"

export function CookView(props: CookViewProps) {
	const { rootRef, keys, session, confirm, requestClose, layout } = useCookController(props)
	const next = props.queue?.next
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
			<CookLayout {...layout} />
			{session.state.phase === "handoff" && next ? (
				<Handoff
					title={props.recipe.title}
					next={next.title}
					desktop={layout.desktop}
					onStart={() => props.onNextDish(next)}
					onNotYet={requestClose}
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
