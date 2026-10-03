#!/usr/bin/env bun
/**
 * Local-backend proof (run via `scripts/e2e-backend.sh proof` after `up`). Free: fake model only.
 *   1. ensures the local test account (backend reviewer path) + its fixture household
 *   2. signs in with email + password through better-auth (cross-domain, Origin = web dev origin)
 *   3. one chat turn that writes: expects the fake's text and a `data-change` receipt
 *   4. one text import: expects status "review" with the fake recipe, then saves it
 * Exits non-zero on the first failed expectation. Prints no secrets (password and JWT stay in memory).
 */
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { parseDotenv, readDotenv } from "./lib/dotenv-peek.ts"

const BACKEND_DIR =
	process.env.BACKEND_DIR ?? join(process.env.HOME ?? "", "Developer/buna-agent-web")
const CLOUD = "http://127.0.0.1:3210"
const SITE = "http://127.0.0.1:3211"
const ORIGIN = process.env.WEB_ORIGIN ?? "http://localhost:5173"
const EMAIL = "reviewer@heybuna.com" // the backend's fixed local test identity (reviewer.ts)

function fail(msg: string): never {
	console.error(`proof: FAIL: ${msg}`)
	process.exit(1)
}
const ok = (msg: string) => console.log(`proof: ok: ${msg}`)

const envLocal = readFileSync(join(BACKEND_DIR, ".env.local"), "utf8")
const deployment = parseDotenv(envLocal).CONVEX_DEPLOYMENT ?? ""
if (
	!/^anonymous:anonymous-[a-z0-9-]+$/.test(deployment) ||
	!envLocal.includes(`NEXT_PUBLIC_CONVEX_URL=${CLOUD}`)
)
	fail("BACKEND_DIR/.env.local is not the anonymous local backend; refusing")
// The Convex CLI also reads .env and prefers a deploy key from either file over CONVEX_DEPLOYMENT.
for (const file of [".env.local", ".env"]) {
	const env = readDotenv(join(BACKEND_DIR, file))
	const overrides = [
		"CONVEX_DEPLOY_KEY",
		"CONVEX_DEPLOYMENT_TOKEN",
		"CONVEX_SELF_HOSTED_URL",
		"CONVEX_SELF_HOSTED_ADMIN_KEY",
		"CONVEX_OVERRIDE_ACCESS_TOKEN",
	].filter((name) => env[name])
	if (overrides.length > 0) fail(`BACKEND_DIR/${file} sets ${overrides.join(", ")}; refusing`)
	if (env.CONVEX_DEPLOYMENT && env.CONVEX_DEPLOYMENT !== deployment)
		fail(`BACKEND_DIR/${file} names another deployment; refusing`)
}

function convex(...args: string[]): string {
	const env: Record<string, string | undefined> = {
		...process.env,
		CONVEX_DEPLOYMENT: deployment,
		PATH: `/opt/homebrew/opt/node@22/bin:${process.env.PATH}`,
	}
	for (const k of [
		"CONVEX_DEPLOY_KEY",
		"CONVEX_DEPLOYMENT_TOKEN",
		"CONVEX_OVERRIDE_ACCESS_TOKEN",
		"CONVEX_SELF_HOSTED_URL",
		"CONVEX_SELF_HOSTED_ADMIN_KEY",
		"CONVEX_URL",
	])
		delete env[k]
	const r = Bun.spawnSync(["bunx", "convex", ...args], {
		cwd: BACKEND_DIR,
		env,
		stdout: "pipe",
		stderr: "pipe",
	})
	if (r.exitCode !== 0) fail(`convex ${args[0]} ${args[1] ?? ""} exited ${r.exitCode}`)
	return r.stdout.toString().trim()
}

// Before the first write: the CLI must resolve to the local backend, whatever the files said.
const target = (JSON.parse(convex("function-spec")) as { url?: string }).url
if (target !== CLOUD)
	fail(`the Convex CLI resolved to ${target ?? "nothing"}, not ${CLOUD}; refusing`)

const { householdId } = JSON.parse(convex("run", "reviewer:ensureReviewerHousehold", "{}")) as {
	householdId: string
}
convex("run", "reviewer:seedReviewerFixtures", JSON.stringify({ householdId }))
ok("local test account + fixture household")

const password = convex("env", "get", "BUNA_REVIEWER_PASSWORD")
const signIn = await fetch(`${SITE}/api/auth/sign-in/email`, {
	method: "POST",
	headers: { "content-type": "application/json", origin: ORIGIN },
	body: JSON.stringify({ email: EMAIL, password }),
})
if (!signIn.ok) fail(`sign-in returned ${signIn.status}`)
const jwt = signIn.headers
	.getSetCookie()
	.map((c) => c.match(/^better-auth\.convex_jwt=([^;]+)/)?.[1])
	.find(Boolean)
if (!jwt) fail("sign-in returned no Convex JWT cookie")
ok("signed in with email + password")
const auth = { authorization: `Bearer ${jwt}`, "content-type": "application/json", origin: ORIGIN }

const turn = await fetch(`${SITE}/agent/chat/stream`, {
	method: "POST",
	headers: auth,
	body: JSON.stringify({
		message: "add lemons to my shopping list",
		clientTurnId: `proof-${Date.now()}`,
	}),
})
const sse = await turn.text()
if (!sse.includes('"type":"data-change"')) fail("chat turn produced no data-change receipt")
if (!sse.includes("Added 2 lemons")) fail("chat turn did not stream the fake model's text")
ok("chat turn on the fake model: text + data-change receipt")

async function api(kind: "query" | "mutation", path: string, args: unknown) {
	const r = await fetch(`${CLOUD}/api/${kind}`, {
		method: "POST",
		headers: auth,
		body: JSON.stringify({ path, args, format: "json" }),
	})
	// biome-ignore lint/suspicious/noExplicitAny: untyped wire JSON from the local backend (proof script)
	const j = (await r.json()) as { status: string; value?: any; errorMessage?: string }
	if (j.status !== "success") fail(`${path}: ${j.errorMessage ?? j.status}`)
	return j.value
}
const created = await api("mutation", "importJobs:createJob", {
	preExtractedText:
		"Lemon rice for four. 300 g basmati rice, 1 lemon, 2 tbsp butter. Rinse, simmer 15 minutes, stir in butter.",
})
// biome-ignore lint/suspicious/noExplicitAny: untyped wire JSON from the local backend (proof script)
let job: any
for (let i = 0; i < 60; i++) {
	job = await api("query", "importJobs:getJob", { jobId: created.jobId })
	if (!["queued", "processing", "extracting", "running", "pending"].includes(job.status)) break
	await Bun.sleep(1000)
}
if (job.status !== "review") fail(`import ended in '${job.status}' (${job.error ?? "no error"})`)
if (job.extractedData?.title !== "Fake lemon rice") fail("import did not use the fake extraction")
const saved = await api("mutation", "importJobs:saveImportedRecipe", {
	jobId: job.jobId,
	editedData: job.extractedData,
})
if (saved.outcome !== "saved") fail("import save did not return outcome saved")
ok(`text import on the fake model: review -> saved (${saved.slug})`)
console.log("proof: PASS")
