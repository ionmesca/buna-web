// Contract tests run our real adapters (Convex client, runner, actions) against the LOCAL backend
// that B1's scripts/e2e-backend.sh starts on 127.0.0.1:3210/3211, never anything else. They skip,
// with a reason, when that backend is down or no local test account is provided. Run them with
// `bun run test:contract` after `scripts/e2e-backend.sh up`, exporting the local test account as
// BUNA_CONTRACT_EMAIL and BUNA_CONTRACT_PASSWORD (never printed, never a cloud account).
import { createRunner, type Runner } from "@/actions"
import { registry } from "@/app/catalog"
import { type BackendClient, connectClient } from "@/backend"
import { createScreenContext } from "@/context"

export const LOCAL_CLOUD = "http://127.0.0.1:3210"
export const LOCAL_SITE = "http://127.0.0.1:3211"
const ORIGIN = "http://localhost:5173"

async function localBackendUp(): Promise<boolean> {
	try {
		const response = await fetch(`${LOCAL_CLOUD}/version`, { signal: AbortSignal.timeout(1500) })
		return response.ok
	} catch {
		return false
	}
}

/** Why contract tests cannot run here, or null when they can. */
export async function contractSkipReason(): Promise<string | null> {
	if (!(await localBackendUp())) return `no local backend on ${LOCAL_CLOUD}`
	if (!process.env.BUNA_CONTRACT_EMAIL || !process.env.BUNA_CONTRACT_PASSWORD)
		return "BUNA_CONTRACT_EMAIL / BUNA_CONTRACT_PASSWORD not set"
	return null
}

/** Signs the local test account in through better-auth and returns its Convex JWT. */
export async function signIn(): Promise<string> {
	const response = await fetch(`${LOCAL_SITE}/api/auth/sign-in/email`, {
		method: "POST",
		headers: { "content-type": "application/json", origin: ORIGIN },
		body: JSON.stringify({
			email: process.env.BUNA_CONTRACT_EMAIL,
			password: process.env.BUNA_CONTRACT_PASSWORD,
		}),
	})
	if (!response.ok) throw new Error(`local sign-in returned ${response.status}`)
	const jwt = response.headers
		.getSetCookie()
		.map((cookie) => cookie.match(/^better-auth\.convex_jwt=([^;]+)/)?.[1])
		.find(Boolean)
	if (!jwt) throw new Error("local sign-in returned no Convex JWT cookie")
	return jwt
}

export interface ContractApp {
	client: BackendClient
	runner: Runner
	close(): Promise<void>
}

/** The app's real runner and catalogue over a live client on the local backend. */
export async function contractApp(): Promise<ContractApp> {
	const jwt = await signIn()
	const client = connectClient(LOCAL_CLOUD, async () => jwt)
	const runner = createRunner({ registry, client, screen: createScreenContext() })
	return { client, runner, close: () => client.close() }
}
