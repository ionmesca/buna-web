// What the approval pages (/authorize, /device) read: the person whose Buna is being opened, their
// households, and the app or tool that asks.
import { useEffect, useMemo, useState } from "react"
import {
	AUTH_COPY,
	api,
	ERROR_COPY,
	querySpec,
	toUserFacingError,
	useBackend,
	useBackendQuery,
	useSession,
} from "@/backend"
import { type AppPreview, appPreviewSchema, deviceRequestSchema } from "@/backend/schemas/approval"
import {
	type CurrentUser,
	currentUserSchema,
	type HouseholdSummary,
} from "@/backend/schemas/session"
import { browserRegion } from "@/lib/region"
import { type AppRequest, checkable } from "./app-request"
import { householdsSpec, useLinkedAuth } from "./data"

/** The backend's own words for a request that isn't whole. */
export const MISSING = "Missing required OAuth parameters."

/** Nothing was being saved, so a lost connection only needs another try. */
function troubleReading(error: unknown) {
	const { code, message } = toUserFacingError(error)
	return code === "connection_lost" ? AUTH_COPY.unreachable : message
}

/** How long the backend may take to know who is signed in before the page says something is wrong. */
const KNOWN_WITHIN_MS = 10_000

export type Approver =
	| { status: "signedOut" }
	| { status: "loading" }
	| { status: "failed"; message: string; retry(): void }
	| { status: "ready"; account: CurrentUser & object; households: readonly HouseholdSummary[] }

/**
 * The signed-in person and the households they can open to an app. Someone who has just signed up on
 * the way here gets their first household now: these pages come before onboarding.
 */
export function useApprover(): Approver {
	useLinkedAuth()
	const { client } = useBackend()
	const session = useSession()
	const signedIn = session.status === "signedIn"
	const user = useBackendQuery(
		signedIn
			? querySpec(api.users.getCurrentUser, {}, (raw) => currentUserSchema.parse(raw))
			: "skip",
	)
	const households = useBackendQuery(signedIn ? householdsSpec() : "skip")
	const account = user.status === "ready" ? user.data : null
	const [attempt, setAttempt] = useState(0)
	const [housed, setHoused] = useState<{ id: string; trouble?: string } | null>(null)

	const id = account?.id
	// biome-ignore lint/correctness/useExhaustiveDependencies: `attempt` is Retry
	useEffect(() => {
		if (!id) return
		let gone = false
		const region = browserRegion()
		client.mutation(api.users.ensureHouseholdForAuthorization, region ? { region } : {}).then(
			() => !gone && setHoused({ id }),
			(error) => !gone && setHoused({ id, trouble: troubleReading(error) }),
		)
		return () => {
			gone = true
		}
	}, [client, id, attempt])

	const [late, setLate] = useState(false)
	const unknown = signedIn && !id
	// biome-ignore lint/correctness/useExhaustiveDependencies: `attempt` is Retry
	useEffect(() => {
		setLate(false)
		if (!unknown) return
		const timer = setTimeout(() => setLate(true), KNOWN_WITHIN_MS)
		return () => clearTimeout(timer)
	}, [unknown, attempt])

	const retry = () => {
		setHoused(null)
		setAttempt((count) => count + 1)
		if (user.status === "error") user.retry()
		if (households.status === "error") households.retry()
	}
	if (session.status === "signedOut") return { status: "signedOut" }
	if (user.status === "error") return { status: "failed", message: user.error.message, retry }
	if (households.status === "error")
		return { status: "failed", message: households.error.message, retry }
	if (late) return { status: "failed", message: ERROR_COPY.generic, retry }
	const mine = housed?.id === id ? housed : null
	if (mine?.trouble) return { status: "failed", message: mine.trouble, retry }
	if (!account || !mine || households.status !== "ready" || households.data.length === 0)
		return { status: "loading" }
	return { status: "ready", account, households: households.data }
}

/** The household chosen on the page, else the person's default one. */
export function chosenHousehold(
	households: readonly HouseholdSummary[],
	chosen: string | null,
): HouseholdSummary | undefined {
	return (
		households.find((household) => household.householdId === chosen) ??
		households.find((household) => household.isDefault) ??
		households[0]
	)
}

export type AppCheck =
	| { status: "checking" }
	/** The request can't be granted as the app wrote it. Asking again would say the same. */
	| { status: "refused"; message: string }
	| { status: "failed"; message: string }
	| { status: "ready"; app: AppPreview }

/** Who asks and for what, checked by the backend once the person is known (`ready`). */
export function useAppCheck(request: AppRequest, ready: boolean) {
	const { client } = useBackend()
	const [check, setCheck] = useState<AppCheck>({ status: "checking" })
	const [attempt, setAttempt] = useState(0)
	const args = useMemo(() => checkable(request), [request])
	// biome-ignore lint/correctness/useExhaustiveDependencies: `attempt` is Retry
	useEffect(() => {
		if (!ready) return
		if (!args) return setCheck({ status: "refused", message: MISSING })
		let gone = false
		const settle = (next: AppCheck) => {
			if (!gone) setCheck(next)
		}
		settle({ status: "checking" })
		client
			.action(api.oauthServer.previewAuthorizationRequest, args)
			.then((raw) => {
				const app = appPreviewSchema.parse(raw)
				if (app.ok) settle({ status: "ready", app })
				else if (app.error === "server_error")
					settle({ status: "failed", message: app.errorDescription })
				else settle({ status: "refused", message: app.errorDescription })
			})
			.catch((error) => settle({ status: "failed", message: troubleReading(error) }))
		return () => {
			gone = true
		}
	}, [client, args, ready, attempt])
	return { check, retry: () => setAttempt((count) => count + 1) }
}

/** The tool showing `userCode` in a terminal; null when no such code is waiting. */
export function useDeviceRequest(userCode: string | null) {
	return useBackendQuery(
		userCode
			? querySpec(api.deviceAuth.lookupDeviceRequest, { userCode }, (raw) =>
					deviceRequestSchema.parse(raw),
				)
			: "skip",
	)
}
