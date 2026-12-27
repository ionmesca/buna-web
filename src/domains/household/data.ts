// Household reads (S10 owns): the signed-in person's current household, this install's instance
// status, and the instance owner's setup status. Other domains read these through index.ts.
import { useMemo } from "react"
import { api, type Loadable, querySpec, remembered, useBackendQuery } from "@/backend"
import {
	type HouseholdDoc,
	type HouseholdSummary,
	householdDocSchema,
	householdSummariesSchema,
} from "@/backend/schemas/household"
import type { SetupStatus } from "./rules"

export type { SetupStatus }

export interface Household {
	id: string
	name: string
	/** Default servings for new plans and recipes (FALLBACK_SERVINGS when the household set none). */
	servings: number
	/** The household's units; the backend reads a missing value as metric. */
	measurementSystem: "metric" | "us"
	/** The signed-in member owns this household (manages members and invites). */
	isOwner: boolean
}

export interface InstanceStatus {
	claimed: boolean
	edition: "self_host" | "cloud"
	isInstanceOwner: boolean
}

/** What a recipe or plan scales to when the household never chose a number. */
export const FALLBACK_SERVINGS = 2

/**
 * Edge parse of `households:getHousehold` plus `householdMembers:listHouseholdsForUser` (which
 * carries the signed-in person's role): the household, or null when the person has none.
 */
export function readHousehold(rawHousehold: unknown, rawMemberships: unknown): Household | null {
	return joinHousehold(
		householdDocSchema.parse(rawHousehold),
		householdSummariesSchema.parse(rawMemberships ?? []),
	)
}

function joinHousehold(doc: HouseholdDoc, memberships: HouseholdSummary[]): Household | null {
	if (!doc) return null
	const mine = memberships.find((row) => row.householdId === doc.householdId)
	return {
		id: doc.householdId,
		name: doc.name,
		servings: doc.defaultServings ?? FALLBACK_SERVINGS,
		measurementSystem: doc.measurementSystem ?? "metric",
		isOwner: mine?.role === "owner",
	}
}

/** Two live reads as one: loading until both answer, the first error wins, then `combine`. */
function both<A, B, T>(a: Loadable<A>, b: Loadable<B>, combine: (a: A, b: B) => T): Loadable<T> {
	if (a.status === "error") return a
	if (b.status === "error") return b
	if (a.status === "loading" || b.status === "loading") return { status: "loading" }
	return {
		status: "ready",
		data: combine(a.data, b.data),
		reconnecting: a.reconnecting || b.reconnecting,
	}
}

// Shapes are checked at the edge, so a surprise answer is the query's error (with Retry), not a crash.
const householdSpec = remembered(
	querySpec(api.households.getHousehold, {}, (raw) => householdDocSchema.parse(raw)),
)
const membershipsSpec = remembered(
	querySpec(api.householdMembers.listHouseholdsForUser, {}, (raw) =>
		householdSummariesSchema.parse(raw),
	),
)

/**
 * The signed-in person's current household (their default one); null when they have none. With no
 * membership the household read is not asked at all (it refuses a person without a household).
 */
export function useHousehold(): Loadable<Household | null> {
	const memberships = useBackendQuery(membershipsSpec)
	const none = memberships.status === "ready" && memberships.data.length === 0
	const doc = useBackendQuery(none ? "skip" : householdSpec)
	return useMemo((): Loadable<Household | null> => {
		if (none && memberships.status === "ready")
			return { status: "ready", data: null, reconnecting: memberships.reconnecting }
		return both(doc, memberships, joinHousehold)
	}, [doc, memberships, none])
}

const instanceSpec = remembered(querySpec(api.selfHost.instanceStatus, {}))

/** `selfHost:instanceStatus`: claimed, edition, and whether this person is the instance owner. */
export function useInstanceStatus(): Loadable<InstanceStatus> {
	return useBackendQuery(instanceSpec)
}

/** Remembered: Plan's card stands above the meals, so one that came late would push them down. */
const setupSpec = remembered(
	querySpec(api.selfHost.setupStatus, {}, (raw): SetupStatus | null =>
		raw.ok
			? {
					agentKeySet: raw.agentKeySet,
					voiceKeySet: raw.voiceKeySet,
					emailKeySet: raw.emailKeySet,
					webSearchKeySet: raw.webSearchKeySet,
					invitesSent: raw.invitesSent,
					ownAgentConnected: (raw as { ownAgentConnected?: boolean }).ownAgentConnected === true,
				}
			: null,
	),
)

/**
 * `selfHost:setupStatus` for the instance owner; null for everyone else (a `forbidden` answer also
 * reads as null). Self-host only: a cloud edition has no setup. Asked with the instance's own status,
 * not after it, so Plan's card comes with the meals it stands above.
 */
export function useSetupStatus(): Loadable<SetupStatus | null> {
	const instance = useInstanceStatus()
	const asks =
		instance.status !== "ready" ||
		(instance.data.isInstanceOwner && instance.data.edition === "self_host")
	const setup = useBackendQuery(asks ? setupSpec : "skip")
	return useMemo((): Loadable<SetupStatus | null> => {
		if (instance.status !== "ready") return instance
		if (!asks) return { status: "ready", data: null, reconnecting: instance.reconnecting }
		return setup
	}, [instance, asks, setup])
}
