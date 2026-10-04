// Between the dishes of one dinner (native CookHandoff, recipe-proto v1 .ho): "Rice, done", what is
// next, Start next dish, Not yet. No tally, no haptic, no feedback: those wait for the last dish
// (decision one-dish-at-a-time). Rises in once, 400 ms snappy; a fade with reduced motion.
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import { Kbd } from "./Kbd"

export interface HandoffProps {
	title: string
	next: string
	desktop: boolean
	onStart: () => void
	onNotYet: () => void
}

export function Handoff({ title, next, desktop, onStart, onNotYet }: HandoffProps) {
	return (
		<section
			aria-label={`${title}, done`}
			className="absolute inset-0 z-20 flex flex-col items-center overflow-y-auto bg-background px-xxl pt-[calc(env(safe-area-inset-top)+86px)] pb-10 text-center transition-[opacity,translate] duration-(--dur-celebrate) ease-snappy starting:translate-y-(--rise-lg) starting:opacity-0 motion-reduce:duration-(--dur-press) motion-reduce:starting:translate-y-0 desktop:pt-16"
		>
			<span
				aria-hidden
				className="grid size-16 place-items-center rounded-full bg-action-affirmative text-ink-on-solid"
			>
				<Icon name="check" className="size-8" />
			</span>
			<h1 className="mt-xl max-w-[440px] text-title text-label-primary [overflow-wrap:anywhere]">
				{title}, done
			</h1>
			<p className="mt-1.5 text-subtitle text-label-secondary">Next: {next}</p>
			<div className="mt-8 flex w-full max-w-[354px] flex-col items-center gap-xs">
				<Button variant="affirmative" className="h-[54px] w-full" onClick={onStart} autoFocus>
					<span className="truncate">Start next dish</span>
				</Button>
				<Button variant="quiet" onClick={onNotYet} className="gap-sm">
					Not yet
					{desktop ? <Kbd>Esc</Kbd> : null}
				</Button>
			</div>
		</section>
	)
}
