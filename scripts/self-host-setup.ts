#!/usr/bin/env bun
// Sets up a self-hosted Buna on the Convex deployment this checkout points at (self-host/INSTALL.md):
// makes a sign-in secret, pushes the functions, builds the web app and uploads it to the same
// deployment, and prints the owner's one-time claim link. Safe to run again, and how a Buna is
// updated: it keeps the secret, and once the Buna has an owner it prints no claim link.
//
//   bun run self-host:setup           a dev or self-hosted deployment
//   bun run self-host:setup --prod    a Convex cloud production one
//
// The app is then at the deployment's own address. To put it on another static host, or to run it
// from `bun run dev`, say where with --site-url <url>; setup then leaves the upload to you.
//
// It never prints a secret. The claim link is for the person who will own this Buna: show it to them.
import { randomBytes } from "node:crypto"
import { existsSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { deploymentVerdict, openDenylist, PREVIEW_DEPLOYMENT } from "./lib/denylist.ts"
import { readDotenv } from "./lib/dotenv-peek.ts"
import { repoRoot } from "./lib/repo.ts"
import { answers, pushCommand, runsHere } from "./lib/self-host.ts"

const args = process.argv.slice(2)
const prod = args.includes("--prod")
const siteArg = args[args.indexOf("--site-url") + 1]

function die(message: string): never {
	console.error(`self-host:setup: ${message}`)
	process.exit(1)
}

/** Where --site-url says the app lives; undefined without it. */
function askedSite(): string | undefined {
	if (!args.includes("--site-url")) return undefined
	if (!siteArg) die("--site-url needs an address")
	try {
		const url = new URL(siteArg)
		if (url.protocol !== "https:" && url.hostname !== "localhost" && url.hostname !== "127.0.0.1")
			die("the site URL must be https (http only for localhost)")
		return url.origin
	} catch {
		return die(`not a URL: ${siteArg}`)
	}
}

/** Runs the Convex CLI on this checkout's deployment (and production with --prod). */
function convex(command: string[], options: { show?: boolean; input?: string } = {}) {
	const run = Bun.spawnSync(["npx", "convex", ...command, ...(prod ? ["--prod"] : [])], {
		cwd: repoRoot,
		stdin: options.input === undefined ? "ignore" : Buffer.from(options.input),
		stdout: options.show ? "inherit" : "pipe",
		stderr: options.show ? "inherit" : "pipe",
	})
	return { ok: run.exitCode === 0, out: run.stdout?.toString().trim() ?? "" }
}

/** Buna's own deployments are never a self-hosted one; a maintainer's key can tell them apart. */
function refuseBunasOwn() {
	const env = { ...readDotenv(join(repoRoot, ".env.local")), ...process.env }
	// CONVEX_DEPLOYMENT is "dev:name", a deploy key "prod:name|secret": both name the deployment.
	const names = [env.CONVEX_DEPLOYMENT, env.CONVEX_DEPLOY_KEY]
		.map(
			(value) =>
				value
					?.split("|")[0]
					.replace(/^[a-z]+:/, "")
					.split(/\s/)[0],
		)
		.filter((name): name is string => Boolean(name))
	const denylist = openDenylist()
	for (const name of names)
		if (
			deploymentVerdict(name, denylist) === "refused" ||
			denylist?.digest(name) === PREVIEW_DEPLOYMENT
		)
			die("this checkout points at one of Buna's own deployments; use your own")
	if (env.CONVEX_DEPLOY_KEY && !prod)
		die("a CONVEX_DEPLOY_KEY is set; pass --prod if it is your own production deployment")
}

/** Runs a step whose output matters only when it fails. */
function quietly(command: string[], failure: string, env: Record<string, string> = {}) {
	const run = Bun.spawnSync(command, {
		cwd: repoRoot,
		env: { ...process.env, ...env },
		stdout: "pipe",
		stderr: "pipe",
	})
	if (run.exitCode === 0) return
	console.error(`${run.stdout}${run.stderr}`.trim().split("\n").slice(-20).join("\n"))
	die(failure)
}

const asked = askedSite()
refuseBunasOwn()

const dotenv = readDotenv(join(repoRoot, ".env.local"))
const deployment = process.env.CONVEX_DEPLOYMENT || dotenv.CONVEX_DEPLOYMENT
if (deployment && (process.env.CONVEX_SELF_HOSTED_URL || dotenv.CONVEX_SELF_HOSTED_URL))
	die(
		".env.local names two backends. To use your own server, remove its CONVEX_DEPLOYMENT line and run this again",
	)
const here = !prod && runsHere(deployment)
// The CLI starts a stopped one for a moment for each command, but the upload needs it to stay.
if (here && !(await answers(dotenv.VITE_CONVEX_URL)))
	die(
		`the backend on this computer doesn't answer at ${dotenv.VITE_CONVEX_URL || "any address (VITE_CONVEX_URL in .env.local is empty)"}. Start it with \`npx convex dev\` in another terminal, leave it running, and run this again`,
	)

console.log("1/4 Settings")
const before = convex(["env", "get", "SITE_URL"])
if (!before.ok)
	die("could not reach a Convex deployment. Run `npx convex dev` first (self-host/INSTALL.md)")
const secret = convex(["env", "get", "BETTER_AUTH_SECRET"])
if (!secret.ok) die("could not read the deployment's settings; nothing was changed")
if (!secret.out) {
	// On stdin, so the secret never shows in the process list.
	const made = randomBytes(32).toString("base64url")
	if (!convex(["env", "set", "BETTER_AUTH_SECRET"], { input: made }).ok)
		die("could not set BETTER_AUTH_SECRET")
	console.log("   made a new sign-in secret (kept on the deployment, never shown)")
}

console.log("2/4 Functions")
const push = pushCommand(prod, deployment)
if (!push)
	console.log("   `npx convex dev` sends them: its last line should be `Convex functions ready!`")
else {
	const pushed = Bun.spawnSync(["npx", "convex", ...push], {
		cwd: repoRoot,
		stdout: "inherit",
		stderr: "inherit",
	})
	if (pushed.exitCode !== 0) die("the push failed; the lines above say why")
}

console.log("3/4 Web app (building and sending it takes a minute or two)")
const status = JSON.parse(convex(["run", "admin:status"]).out || "null") as {
	claimed: boolean
	webConfig: { convexUrl: string | null; convexSiteUrl: string | null }
} | null
const own = status?.webConfig.convexSiteUrl?.replace(/\/$/, "")
if (!status || !own)
	die(
		here
			? "the functions aren't there yet. Wait until `npx convex dev` says they are ready, and run this again"
			: "the functions are pushed but admin:status did not answer",
	)
/** An address another host serves; localhost is `bun run dev`, and Convex's are this kind of setup. */
const elsewhere = (url: string) =>
	url !== own && !/^http:|\/\/(localhost|127\.0\.0\.1)(:|$)|\.convex\.site$/.test(url)
// Said now, or another host's address said on an earlier run, or this deployment's own address.
const site = asked ?? (before.out && elsewhere(before.out) ? before.out : own)
if (site !== before.out && !convex(["env", "set", "SITE_URL", site]).ok)
	die("could not set SITE_URL")
const hosted = site === own
if (hosted || elsewhere(site))
	quietly(["bun", "run", "build"], "the build failed", { VITE_FAKE_BACKEND: "" })
const config = `window.BUNA_CONFIG = { appUrl: window.location.origin, ...${JSON.stringify(status.webConfig)} }\n`
const dist = join(repoRoot, "dist")
if (existsSync(dist)) writeFileSync(join(dist, "config.js"), config)
if (hosted) {
	quietly(
		["npx", "static-hosting", "upload", "--dist", "dist", ...(prod ? ["--prod"] : [])],
		"the web app could not be uploaded; run this again",
	)
	console.log(`   your Buna is at ${site}`)
} else if (elsewhere(site))
	console.log(
		`   built dist/; upload it to ${site}\n   (to have Convex serve it instead: --site-url ${own})`,
	)
else console.log(`   the app is expected at ${site}`)

console.log("4/4 Owner")
if (status.claimed)
	console.log("   this Buna has an owner; they add people from Settings › Household")
else {
	const link = JSON.parse(convex(["run", "admin:claimLink"]).out || '""') as string
	if (!link) die("could not make a claim link")
	console.log(
		`   claim link (one use, 24 hours; whoever opens it first owns this Buna):\n   ${link}`,
	)
}
