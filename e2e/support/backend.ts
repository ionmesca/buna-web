/**
 * The e2e harness's door to the LOCAL backends (B1). Specs and global setup use it to mint and claim
 * an owner, sign in, call Convex functions over HTTP and run one admin command. It never talks to a
 * cloud deployment: every URL here is loopback, and admin commands go through
 * `scripts/e2e-backend.sh`, which refuses anything else.
 *
 * Lanes (fixed ports, see scripts/e2e-backend.sh):
 *   seeded   backend 127.0.0.1:3210/3211, web http://localhost:5173
 *   pristine backend 127.0.0.1:3310/3311, web http://localhost:5174 (a fresh backend per spec)
 */
import { execFileSync } from "node:child_process"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

export type Lane = "seeded" | "pristine"

export const LANES = {
	seeded: {
		cloud: "http://127.0.0.1:3210",
		site: "http://127.0.0.1:3211",
		origin: "http://localhost:5173",
		webPort: 5173,
	},
	pristine: {
		cloud: "http://127.0.0.1:3310",
		site: "http://127.0.0.1:3311",
		origin: "http://localhost:5174",
		webPort: 5174,
	},
} as const satisfies Record<Lane, { cloud: string; site: string; origin: string; webPort: number }>

/**
 * The local test owner. A test value for a throwaway loopback backend only (never a real account,
 * never used on a cloud deployment): the fictional household's Ana.
 */
export const TEST_OWNER = {
	name: "Ana",
	email: "ana@anas-kitchen.test",
	password: "local e2e only, not a secret",
} as const

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..")
const backendScript = join(repoRoot, "scripts", "e2e-backend.sh")

/**
 * Run one `scripts/e2e-backend.sh` command and return its stdout (stderr passes through). A reset
 * or pristine boot pushes every function, so those get ten minutes; everything else three.
 */
export function backendScriptRun(args: string[]): string {
	const slow = ["reset", "up", "pristine-up", "proof"].includes(args[0] ?? "")
	return execFileSync("bash", [backendScript, ...args], {
		cwd: repoRoot,
		encoding: "utf8",
		stdio: ["ignore", "pipe", "inherit"],
		timeout: slow ? 600_000 : 180_000,
		killSignal: "SIGTERM",
	}).trim()
}

/** `convex run` of an internal or public function on the lane's backend (admin, loopback only). */
export function adminRun<T = unknown>(lane: Lane, fn: string, args: unknown = {}): T {
	const out = backendScriptRun([
		lane === "pristine" ? "pristine-run" : "run",
		fn,
		JSON.stringify(args),
	])
	return (out ? JSON.parse(out) : null) as T
}

export function assertLaneSafe(lane: Lane) {
	backendScriptRun(["assert-safe", lane])
}

/** Mint the one-time owner claim. Returns the raw token (stays in memory, never logged). */
export function mintOwnerClaim(lane: Lane): string {
	return adminRun<{ token: string }>(lane, "selfHost:mintOwnerClaim").token
}

type FunctionKind = "query" | "mutation" | "action"

async function callFunction(
	lane: Lane,
	kind: FunctionKind,
	path: string,
	args: unknown,
	jwt?: string,
): Promise<unknown> {
	const response = await fetch(`${LANES[lane].cloud}/api/${kind}`, {
		method: "POST",
		headers: {
			"content-type": "application/json",
			...(jwt ? { authorization: `Bearer ${jwt}` } : {}),
		},
		body: JSON.stringify({ path, args, format: "json" }),
	})
	const body = (await response.json()) as { status: string; value?: unknown; errorMessage?: string }
	if (body.status !== "success") {
		throw new Error(`${kind} ${path} failed: ${body.errorMessage ?? body.status}`)
	}
	return body.value
}

/** Anonymous calls (instance status, the claim itself). */
export const anonymous = (lane: Lane) => ({
	query: <T>(path: string, args: unknown = {}) =>
		callFunction(lane, "query", path, args) as Promise<T>,
	action: <T>(path: string, args: unknown = {}) =>
		callFunction(lane, "action", path, args) as Promise<T>,
})

export type ClaimResult = { ok: true; claimed: true } | { ok: false; code: string; message: string }

export async function claimOwner(
	lane: Lane,
	token: string,
	owner: { name: string; email: string; password: string } = TEST_OWNER,
	attemptId = crypto.randomUUID(),
): Promise<ClaimResult> {
	return anonymous(lane).action<ClaimResult>("selfHost:claimOwner", { token, ...owner, attemptId })
}

export type Session = {
	lane: Lane
	jwt: string
	query: <T>(path: string, args?: unknown) => Promise<T>
	mutation: <T>(path: string, args?: unknown) => Promise<T>
	action: <T>(path: string, args?: unknown) => Promise<T>
	/** One chat turn through the real stream route; returns the raw SSE text. */
	chatTurn: (message: string) => Promise<string>
}

/** Email + password sign-in through Better Auth, as the web app's origin. */
export async function signIn(
	lane: Lane,
	credentials: { email: string; password: string } = TEST_OWNER,
): Promise<Session> {
	const { site, origin } = LANES[lane]
	const response = await fetch(`${site}/api/auth/sign-in/email`, {
		method: "POST",
		headers: { "content-type": "application/json", origin },
		body: JSON.stringify(credentials),
	})
	if (!response.ok) throw new Error(`sign-in returned ${response.status}`)
	// Older backends hand the Convex JWT back as a cookie on sign-in. Since the first-party session
	// (buna #251) they don't: the JWT comes from /api/auth/convex/token, asked with the session cookie.
	const cookies = response.headers.getSetCookie()
	let jwt = cookies
		.map((cookie) => cookie.match(/^better-auth\.convex_jwt=([^;]+)/)?.[1])
		.find(Boolean)
	if (!jwt) {
		const session = cookies.find((cookie) => cookie.startsWith("better-auth.session_token="))
		if (session) {
			const token = await fetch(`${site}/api/auth/convex/token`, {
				headers: { cookie: session.split(";")[0] ?? "", origin },
			})
			if (token.ok) jwt = ((await token.json()) as { token?: string }).token
		}
	}
	if (!jwt) throw new Error("sign-in returned no Convex JWT")
	const call =
		(kind: FunctionKind) =>
		(path: string, args: unknown = {}) =>
			callFunction(lane, kind, path, args, jwt)
	return {
		lane,
		jwt,
		query: call("query") as Session["query"],
		mutation: call("mutation") as Session["mutation"],
		action: call("action") as Session["action"],
		chatTurn: async (message) => {
			const turn = await fetch(`${site}/agent/chat/stream`, {
				method: "POST",
				headers: { authorization: `Bearer ${jwt}`, "content-type": "application/json", origin },
				body: JSON.stringify({ message, clientTurnId: `e2e-${crypto.randomUUID()}` }),
			})
			return turn.text()
		},
	}
}

/** A fresh instance's first account: mint, claim, sign in. */
export async function claimAndSignIn(lane: Lane): Promise<Session> {
	const claimed = await claimOwner(lane, mintOwnerClaim(lane))
	if (!claimed.ok) throw new Error(`claim failed: ${claimed.code}`)
	return signIn(lane)
}

type ImportJob = {
	jobId: string
	status: string
	error?: string
	extractedData?: { title?: string } & Record<string, unknown>
}

/**
 * A text import on the fake model, waited to review and saved. `name` becomes the recipe title and
 * `ingredients` its ingredient list (the fake extraction honours "Recipe name: …" and
 * "Ingredients: a; b."); without them the fake's own lemon rice ingredients stand.
 */
export async function importAndSave(
	session: Session,
	name: string,
	ingredients?: string[],
): Promise<{ slug: string; recipeId: string }> {
	const listed = ingredients
		? `Ingredients: ${ingredients.join("; ")}.`
		: "300 g rice, 1 lemon, 2 tbsp butter, 1 tsp salt."
	const created = await session.mutation<{ jobId: string }>("importJobs:createJob", {
		preExtractedText: `Recipe name: ${name}. Serves four. ${listed} Rinse the rice. Simmer 15 minutes. Stir in the butter.`,
	})
	let job: ImportJob | null = null
	for (let attempt = 0; attempt < 60; attempt += 1) {
		job = await session.query<ImportJob>("importJobs:getJob", { jobId: created.jobId })
		if (job.status === "review" || job.status === "failed" || job.status === "saved") break
		await new Promise((resolve) => setTimeout(resolve, 500))
	}
	if (job?.status !== "review") {
		throw new Error(`import of ${name} ended in ${job?.status} (${job?.error ?? "no error"})`)
	}
	const saved = await session.mutation<{ outcome: string; slug: string; recipeId: string }>(
		"importJobs:saveImportedRecipe",
		{ jobId: job.jobId, editedData: job.extractedData },
	)
	if (saved.outcome !== "saved") throw new Error(`save of ${name} answered ${saved.outcome}`)
	return { slug: saved.slug, recipeId: saved.recipeId }
}

/** YYYY-MM-DD in UTC, `offset` days from today (the backend's first plan starts at UTC today). */
export function utcDate(offset = 0): string {
	const date = new Date()
	date.setUTCDate(date.getUTCDate() + offset)
	return date.toISOString().slice(0, 10)
}
