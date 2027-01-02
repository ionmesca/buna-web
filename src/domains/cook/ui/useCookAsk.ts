// What is being asked about in Cook: the step on screen, or an ingredient of it. Moving on to another step
// closes a question nobody has asked yet; one that is being talked about stays, under its own step's name,
// while the hands go on.
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useRunner } from "@/actions"
import { useScreenContextStore } from "@/context"

export interface AskAt {
	step: number
	/** By its place in the recipe's list. */
	ingredient?: number
}

export interface CookAsk {
	/** Buna can be asked here; without it an ingredient still opens, with nothing to ask under it. */
	can: boolean
	at: AskAt | null
	/** About a step, or about one ingredient of it. */
	open: (step: number, ingredient?: number) => void
	close: () => void
	onTalking: (talking: boolean) => void
	/** Something was asked here: the question and its answer have the room. */
	talking: boolean
}

export function useCookAsk(step: number): CookAsk {
	const runner = useRunner()
	const screen = useScreenContextStore()
	const def = runner.registry.get("ask_buna")
	const can = def !== undefined && (!def.available || def.available({ screen }))
	const [at, setAt] = useState<AskAt | null>(null)
	const [talking, onTalking] = useState(false)
	const open = useCallback((step: number, ingredient?: number) => {
		onTalking(false)
		setAt(ingredient === undefined ? { step } : { step, ingredient })
	}, [])
	const close = useCallback(() => setAt(null), [])
	const held = useRef(talking)
	held.current = talking
	// biome-ignore lint/correctness/useExhaustiveDependencies: another step is on screen
	useEffect(() => {
		if (!held.current) close()
	}, [step])
	return useMemo(
		() => ({ can, at, open, close, onTalking, talking: at !== null && talking }),
		[can, at, open, close, talking],
	)
}
