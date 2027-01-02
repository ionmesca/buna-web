// What the dock and its chips share: what Cook tells them, and the chip's own shape.
import type { CookRecipe } from "@/backend/schemas/cook"
import type { CookTimer } from "../machine"
import type { StepTimer } from "../rules"

export interface TimerDockProps {
	timers: CookTimer[]
	/** The dish on screen; its Start chips become its running timers. */
	dishKey: string
	/** The dish's steps, which say where a timer is from. */
	steps: CookRecipe["steps"]
	startable: StepTimer[]
	/** The step holds several timers, so the waiting ones say which is which. */
	nameStartable: boolean
	desktop: boolean
	/** The last move came from a key: nothing travels. */
	instant: boolean
	pulse: { ids: string[]; at: number }
	className?: string
	onStart: (timer: StepTimer) => void
	onPause: (id: string) => void
	onResume: (id: string) => void
	onAddMinute: (id: string) => void
	onStop: (id: string) => void
	onClear: (id: string) => void
	/** A timer's menu has closed: if its chip is not there to take the focus, Cook gives it a place. */
	onFocusLost: () => void
}

export const CHIP =
	"pointer-events-auto relative flex h-full min-h-16 w-full items-center gap-md whitespace-nowrap rounded-capsule text-row-title tabular desktop:min-h-12 desktop:gap-sm desktop:text-subtitle-strong transition-[background-color,color,scale] duration-(--dur-cross-off) ease-out active:scale-(--press-scale)"
