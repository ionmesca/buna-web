// Household reads (S10 owns). Placeholders keep every consumer compiling and loading; see index.ts.
import type { Loadable } from "@/backend"

export interface Household {
	id: string
	name: string
	/** Default servings for new plans and recipes. */
	servings: number
	measurementSystem: "metric" | "us"
	/** The signed-in member owns this household (manages members and invites). */
	isOwner: boolean
}

export interface InstanceStatus {
	claimed: boolean
	edition: "self_host" | "cloud"
	isInstanceOwner: boolean
}

export interface SetupStatus {
	agentKeySet: boolean
	emailKeySet: boolean
	voiceKeySet: boolean
	webSearchKeySet: boolean
	invitesSent: boolean
}

const loading = { status: "loading" } as const

/** The signed-in person's current household (`households:getHousehold`); null when they have none. */
export function useHousehold(): Loadable<Household | null> {
	return loading
}

/** `selfHost:instanceStatus`: claimed, edition, and whether this person is the instance owner. */
export function useInstanceStatus(): Loadable<InstanceStatus> {
	return loading
}

/** `selfHost:setupStatus` for the instance owner; null for everyone else. */
export function useSetupStatus(): Loadable<SetupStatus | null> {
	return loading
}

/** Edge parse of `households:getHousehold` (a `v.any()` return) for the signed-in member. */
export function readHousehold(_raw: unknown, _userId: string): Household {
	throw new Error("readHousehold is not built yet (S10)")
}

/** Whether the setup pill can go: every key the edition needs is set and someone was invited. */
export function setupDone(_status: SetupStatus): boolean {
	return false
}
