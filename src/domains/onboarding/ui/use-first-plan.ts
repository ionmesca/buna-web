// The "Next 3 days" step's state: what the instance has (the plan sources and the newest first-plan
// turn), the move that follows (rules.ts nextPlanMove), asking once per visit when the move says
// so, and Plan my meals with its per-card failures.
import { useEffect, useRef, useState } from "react"
import { useRunAction } from "@/actions"
import type { KeepOffPick } from "../allergens"
import { allReady, type RecommendationCard, useFirstPlanTurn, usePlanSources } from "../data"
import { nextPlanMove, type PlanMove } from "../rules"
import { toPlan } from "./plan-ui"

export interface FirstPlanInput {
	headcount: number
	picks: KeepOffPick[]
	leftOut: string[]
	asked: boolean
	onAsked: (asked: boolean) => void
}

export function useFirstPlan({ headcount, picks, leftOut, asked, onAsked }: FirstPlanInput) {
	const sources = usePlanSources()
	const turn = useFirstPlanTurn()
	const suggest = useRunAction("suggest_first_meals")
	const plan = useRunAction("plan_my_meals")
	const [askError, setAskError] = useState<string | null>(null)
	const [failed, setFailed] = useState<string[]>([])
	const [planError, setPlanError] = useState<string | null>(null)
	const asking = useRef(false)
	const ready = allReady([sources, turn] as const)
	const move: PlanMove | null =
		ready.status === "ready"
			? nextPlanMove({ sources: ready.data[0], turn: ready.data[1], asked })
			: null
	const ask = async () => {
		if (asking.current) return
		asking.current = true
		setAskError(null)
		const result = await suggest.run({ headcount, keepOff: picks })
		asking.current = false
		if (result.ok) onAsked(true)
		else setAskError(result.message)
	}
	// biome-ignore lint/correctness/useExhaustiveDependencies: asks once each time the move turns to suggest
	useEffect(() => {
		if (move?.kind === "suggest") void ask()
	}, [move?.kind])
	const cards: RecommendationCard[] =
		ready.status === "ready" && move?.kind === "cards" ? (ready.data[1]?.cards ?? []) : []
	/** Adds these cards in order; true when every one landed. */
	const planThese = async (ids: string[]) => {
		setPlanError(null)
		const result = await plan.run({ recommendationIds: ids })
		if (!result.ok) {
			setFailed((now) => [...new Set([...now, ...ids])])
			setPlanError(result.message)
			return false
		}
		const failures = (result.data as { failed?: Array<{ id: string }> } | undefined)?.failed ?? []
		setFailed((now) => [
			...now.filter((id) => !ids.includes(id)),
			...failures.map((failure) => failure.id),
		])
		return failures.length === 0
	}
	return {
		ready,
		move,
		cards,
		pending: toPlan(cards, leftOut),
		failed,
		askError,
		retryAsk: () => void ask(),
		planError,
		planning: plan.pending,
		planThese,
		webSearch: ready.status === "ready" && ready.data[0].webSearch,
	}
}
