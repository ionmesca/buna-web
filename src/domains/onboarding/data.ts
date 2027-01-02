// Onboarding's reads: the kitchen as its agent or its people set it up, live (the connect step fills in
// while the agent works), and the dishes to choose the first dinners from.
import { useEffect, useState } from "react"
import {
	api,
	type Loadable,
	querySpec,
	toUserFacingError,
	type UserFacingError,
	useBackend,
	useBackendQuery,
} from "@/backend"
import {
	type Board,
	type BoardDish,
	boardSchema,
	type Kitchen,
	type KitchenPerson,
	kitchenSchema,
} from "@/backend/schemas/kitchen"
import { type OnboardingState, onboardingStateSchema } from "@/backend/schemas/onboarding"
import { connectedTokensSchema } from "@/backend/schemas/settings"
import type { PlanningAgent } from "./agents"
import { connectedAs } from "./connected"

export type { Board, BoardDish, Kitchen, KitchenPerson }

const kitchenSpec = querySpec(api.kitchen.get, {}, (raw) => kitchenSchema.parse(raw))
const boardSpec = querySpec(api.kitchen.board, {}, (raw) => boardSchema.parse(raw))
const stateSpec = querySpec(api.agent.onboarding.getState, {}, (raw) =>
	onboardingStateSchema.parse(raw),
)

export const useKitchen = (wanted = true): Loadable<Kitchen> =>
	useBackendQuery(wanted ? kitchenSpec : "skip")

const connectionsSpec = querySpec(api.bearerAuth.listMyConnectionTokens, {}, (raw) =>
	connectedTokensSchema.parse(raw),
)

/** What to call the agent once it is connected, live; null until then, and while that can't be read. */
export function useConnectedAs(agent: PlanningAgent): string | null {
	const connections = useBackendQuery(connectionsSpec)
	const tokens = connections.status === "ready" ? connections.data : null
	const [before, setBefore] = useState<string[] | null>(null)
	if (tokens && !before) setBefore(tokens.map(({ id }) => id))
	return tokens && before ? connectedAs(agent, tokens, before) : null
}

/** How long the live answer may take to follow, and how often the dishes are asked for before it is an
 *  error. */
const FOLLOW_MS = 2000
const TRIES = 3

/** The dishes to choose from, unless they are not `wanted`. When what somebody can't eat has changed they
 *  are chosen afresh first. */
export function useBoard(wanted = true): Loadable<Board> {
	const { client } = useBackend()
	const board = useBackendQuery(wanted ? boardSpec : "skip")
	const [tries, setTries] = useState(1)
	const [failed, setFailed] = useState<UserFacingError | null>(null)
	const due = board.status === "ready" && !board.data.prepared
	useEffect(() => {
		if (!due) return
		let timer: ReturnType<typeof setTimeout> | undefined
		let here = true
		const again = (error: unknown) => {
			if (!here) return
			if (tries % TRIES === 0) setFailed(toUserFacingError(error))
			else timer = setTimeout(() => setTries(tries + 1), FOLLOW_MS)
		}
		// Still due afterwards: somebody said more while they were being chosen.
		client.action(api.kitchenDinners.prepareBoard, {}).then(again, again)
		return () => {
			here = false
			clearTimeout(timer)
		}
	}, [client, due, tries])
	if (!due) return board
	if (!failed) return { status: "loading" }
	const retry = () => {
		setFailed(null)
		setTries(tries + 1)
	}
	return { status: "error", error: failed, retry }
}

/** Whether this household's first session is still open, and what it answered so far. */
export const useOnboardingState = (): Loadable<OnboardingState> => useBackendQuery(stateSpec)
