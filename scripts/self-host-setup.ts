#!/usr/bin/env bun
// Sets up a self-hosted Buna on the Convex deployment this checkout points at (self-host/INSTALL.md):
// sets SITE_URL and a fresh BETTER_AUTH_SECRET, pushes the functions, writes the web app's
// /config.js, and prints the owner's one-time claim link. Safe to run again: it keeps the secret,
// and once the Buna has an owner it prints no claim link.
//
//   bun run self-host:setup --site-url https://buna.example.com          a dev or self-hosted deployment
//   bun run self-host:setup --site-url https://buna.example.com --prod   a Convex cloud production one
//
// It never prints a secret. The claim link is for the person who will own this Buna: show it to them.
import { randomBytes } from "node:crypto"
import { existsSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { deploymentVerdict, openDenylist, PREVIEW_DEPLOYMENT } from "./lib/denylist.ts"
import { readDotenv } from "./lib/dotenv-peek.ts"
import { repoRoot } from "./lib/repo.ts"

const args = process.argv.slice(2)
const prod = args.includes("--prod")
const siteArg = args[args.indexOf("--site-url") + 1]

function die(message: string): never {
	console.error(`self-host:setup: ${message}`)
	process.exit(1)
}

function siteUrl(): string {
	if (!args.includes("--site-url") || !siteArg)
		die("say where the web app will live: --site-url <url>")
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

const site = siteUrl()
refuseBunasOwn()

console.log("1/4 Settings")
if (!convex(["env", "set", "SITE_URL", site]).ok)
	die(
		"could not reach a Convex deployment. Run `npx convex dev --once` first (self-host/INSTALL.md)",
	)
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
const pushed = prod
	? Bun.spawnSync(["npx", "convex", "deploy", "-y"], {
			cwd: repoRoot,
			stdout: "inherit",
			stderr: "inherit",
		})
	: Bun.spawnSync(["npx", "convex", "dev", "--once"], {
			cwd: repoRoot,
			stdout: "inherit",
			stderr: "inherit",
		})
if (pushed.exitCode !== 0) die("the push failed; the lines above say why")

console.log("3/4 Web app config")
const status = JSON.parse(convex(["run", "admin:status"]).out || "null") as {
	claimed: boolean
	webConfig: { convexUrl: string | null; convexSiteUrl: string | null }
} | null
if (!status) die("the functions are pushed but admin:status did not answer")
const config = `window.BUNA_CONFIG = { appUrl: window.location.origin, ...${JSON.stringify(status.webConfig)} }\n`
const dist = join(repoRoot, "dist")
if (existsSync(dist)) {
	writeFileSync(join(dist, "config.js"), config)
	console.log("   wrote dist/config.js; upload dist/ to your static host")
} else console.log(`   after \`bun run build\`, put this in dist/config.js:\n   ${config.trim()}`)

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
