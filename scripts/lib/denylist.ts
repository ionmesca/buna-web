#!/usr/bin/env bun
// The values that must never appear in this repo (leak-scan) or be deployed to (convex-guard):
// a few names, Convex deployments and a host. This file is public, and a plain hash of a short word
// is undone by guessing, so each entry is keyed: HMAC-SHA256(key, sha256(lower-cased value)). The key
// is random, lives outside the repo and is shared by the maintainers (docs/maintaining.md):
//
//   BUNA_DENYLIST_KEY   in the environment (CI: a repository secret), or in this checkout's .env.local
//
// Without the key nothing here can be checked: leak-scan skips these rules and says so (its other
// rules still run), and convex-guard refuses every cloud deployment. A wrong key is an error.
//
//   bun scripts/lib/denylist.ts entry <value>        the line to add below for a new value
//   bun scripts/lib/denylist.ts key-check            KEY_CHECK for the key that is set (a new key)
//   bun scripts/lib/denylist.ts deployment <name>    "allowed", "refused" or "no-key" (convex-guard)
import { createHash, createHmac } from "node:crypto"
import { join } from "node:path"
import { readDotenv } from "./dotenv-peek.ts"
import { repoRoot } from "./repo.ts"

export const KEY_NAME = "BUNA_DENYLIST_KEY"

/** The digest of a fixed phrase under the real key: tells a wrong key from a clean scan. */
const KEY_CHECK = "e130384697bd5f2535e819fee8f2f0033164a1fd09b05712d77ebc859780eb89"
const KEY_CHECK_PHRASE = "buna-web denylist key"

const NAMES = [
	"a21d2572793e35ebe44497b34201dd90d34143d5d9de8bc04d68c82fbec260f5",
	"d8202fd2246f2778cd798e97ae48f2784abf74c6e50fe82d5fd5986c107ce6b7",
	"51c02cb42689d5d13b53febe46ca87469ce7be15f8682f3be112c156c6ec6ec5",
]

/** Deployments no script here may touch: the shared dev one and production. */
export const REFUSED_DEPLOYMENTS = [
	"709010f367924b5a477b323eef65eff8f6c7844756d9f461450c987ce98aafeb",
	"d187140641dd2c36c92e9831a0d4882ad4e4253d105e6272ff5a09f0e5a3293c",
]

/** The web preview's deployment: scripts may push to it, but its name stays out of the repo. */
export const PREVIEW_DEPLOYMENT = "c0830d61d016e4102e502d71630930f29f99375471af0ba9ca4ca9b282b2240a"

const HOSTS = ["98dd56d3b85a7d0316893b9435bd18634820b75d15c480dba747356936e3df96"]

export interface Denylist {
	/** lower-cased words */
	names: Set<string>
	/** bare deployment names (adjective-animal-n) */
	deployments: Set<string>
	/** lower-cased host names */
	hosts: Set<string>
	/** How a value becomes an entry of the sets above. */
	digest: (value: string) => string
}

const hmac = (key: string, text: string) => createHmac("sha256", key).update(text).digest("hex")

export const keyedDigest = (key: string) => (value: string) =>
	hmac(key, createHash("sha256").update(value.toLowerCase()).digest("hex"))

/** The key from the environment, else from .env.local. An empty variable (a fork's CI) means none. */
export function readKey(
	env: Record<string, string | undefined> = process.env,
	envFile = join(repoRoot, ".env.local"),
): string | undefined {
	return (env[KEY_NAME] ?? readDotenv(envFile)[KEY_NAME])?.trim() || undefined
}

/** The denylist, ready to match, or undefined without a key. Throws on a wrong key. */
export function openDenylist(key = readKey()): Denylist | undefined {
	if (key === undefined) return undefined
	if (hmac(key, KEY_CHECK_PHRASE) !== KEY_CHECK)
		throw new Error(`${KEY_NAME} is not the key this denylist was made with (docs/maintaining.md)`)
	return {
		names: new Set(NAMES),
		deployments: new Set([...REFUSED_DEPLOYMENTS, PREVIEW_DEPLOYMENT]),
		hosts: new Set(HOSTS),
		digest: keyedDigest(key),
	}
}

/** What convex-guard.sh acts on. `refused` is a parameter only so tests can name a made-up one. */
export function deploymentVerdict(
	name: string,
	denylist = openDenylist(),
	refused: string[] = REFUSED_DEPLOYMENTS,
): "allowed" | "refused" | "no-key" {
	if (!denylist) return "no-key"
	return refused.includes(denylist.digest(name)) ? "refused" : "allowed"
}

if (import.meta.main) {
	const [command, value] = process.argv.slice(2)
	const needKey = <T>(found: T | undefined): T => {
		if (found === undefined) throw new Error(`set ${KEY_NAME} first (docs/maintaining.md)`)
		return found
	}
	if (command === "key-check") {
		console.log(hmac(needKey(readKey()), KEY_CHECK_PHRASE))
	} else if (command === "entry" && value) {
		console.log(`"${needKey(openDenylist()).digest(value)}",`)
	} else if (command === "deployment" && value) {
		console.log(deploymentVerdict(value))
	} else {
		console.error("usage: denylist.ts entry <value> | key-check | deployment <name>")
		process.exit(2)
	}
}
