// Keeps private data out of an open-source repo (AGENTS.md › Safety). Fails `bun run check`.
//
// Scans every tracked or new file (and its path) for:
//   - the owner's family names            (sha256 of the lower-cased word)
//   - Convex deployment names and hosts    (sha256 of known names, plus any concrete
//                                            <adjective>-<animal>-<n>.convex.cloud/.site host)
//   - the production API host              (sha256)
//   - real email addresses                 (anything outside the example/test domains below)
//   - credentials                          (known key prefixes anywhere; NAME_TOKEN=value style
//                                            assignments whose value looks real, not a placeholder)
//
// The denylist is stored as hashes so this file never contains what it guards against.
// Add an entry: bun scripts/leak-scan.ts --hash <word>  and paste the hash below with a comment.
import { createHash } from "node:crypto"
import { listRepoFiles, readSources, report, type SourceFile, type Violation } from "./lib/repo.ts"

export interface Denylist {
	/** sha256 of lower-cased words */
	names: Set<string>
	/** sha256 of bare deployment names (adjective-animal-n) */
	deployments: Set<string>
	/** sha256 of lower-cased host names */
	hosts: Set<string>
}

const NAME_HASHES = new Set([
	"ce3791bb7b387120cc524d6b770e94b8be2cacf11c04fe78f55b557581c4c353", // owner's family name
	"d6806158f75334002321a9333b6b02b9b84b51433400afb68bb197bddc2db6a5", // owner's first name
	"9ce8db922a8f4a7abd859adee70bd8b7a63321265487da54cf4bed6a69eb3e1b", // family member
])

const DEPLOYMENT_HASHES = new Set([
	"43ca475002ecbad01385bde8db139a1a6f11b6220e76ff2a036fef2fc059a013", // shared dev (same hash as scripts/lib/convex-guard.sh)
	"02deea600a72ca123f09bd29cb30b3ddfaca82b873e8c3899227dd7081dcabe2", // production
	"4b1e924a267d848096206e4b403365405e6517e117d81d5e10bf02acf0efc5fb", // web preview
])

const HOST_HASHES = new Set([
	"cc5068ff40cb18df68d6813164ba66d5c99e62bbf901ad9293d708846701bc68", // production API host
])

/**
 * Files skipped by the name rule: LICENSE carries the copyright holder (it mirrors the backend
 * repo's LICENSE); bun.lock is package metadata whose base64 hashes spell short words by chance.
 */
const NAME_EXEMPT_FILES = new Set(["LICENSE", "bun.lock"])
/** Natural casing only (lemon, Lemon, LEMON): mixed-case runs like "LeMoN" come from hashes and base64. */
const NATURAL_WORD = /^([A-Z]?[a-z]+|[A-Z]+)$/

const ALLOWED_EMAIL_DOMAINS = /(^|\.)(example\.(com|org|net)|example|test|invalid|localhost)$/
const ALLOWED_ADDRESSES = new Set([
	"reviewer@heybuna.com", // the backend's documented local reviewer identity (reviewer.ts)
	"git@github.com", // SSH remote form, not a person
])

/** Shapes of real service credentials. Each match is a leak whatever the file. */
const KEY_SHAPES: RegExp[] = [
	/\bsk-(?:proj-|ant-|or-v1-|svcacct-)?[A-Za-z0-9_-]{20,}/g, // OpenAI, Anthropic, OpenRouter
	/\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{22,})/g, // GitHub
	/\bxox[abprs]-[A-Za-z0-9-]{10,}/g, // Slack
	/\bAKIA[0-9A-Z]{16}\b/g, // AWS access key id
	/\bAIza[0-9A-Za-z_-]{35}\b/g, // Google API key
	/\b[rs]k_live_[A-Za-z0-9]{16,}/g, // Stripe live keys
	/\b(?:prod|dev|preview|project):[A-Za-z0-9:_-]+\|[A-Za-z0-9+/=_-]{20,}/g, // Convex deploy key
	/\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g, // a signed JWT (session token)
	/-----BEGIN [A-Z ]*PRIVATE KEY-----/g,
]
/** NAME=value or NAME: value where NAME says it holds a credential (shell, .env, YAML, docs, code). */
const SECRET_ASSIGNMENT =
	/\b[A-Z][A-Z0-9_]*(?:SECRET|TOKEN|PASSWORD|PASSWD|API_KEY|PRIVATE_KEY|DEPLOY_KEY|ADMIN_KEY|ACCESS_KEY)[A-Z0-9_]*(?:\s*=\s*|:\s+)("[^"]*"|'[^']*'|[^\s"'#;&|),}]+)/g
/** Values that are clearly not a credential: placeholders, expansions, fakes, canaries. */
const NOT_A_SECRET =
	/^$|^[<$*]|\$[({]|\.\.\.|…|fake|dummy|example|placeholder|changeme|redacted|your[-_]|buna-canary-/i
/** A fake credential says so in itself; a word elsewhere on the line does not excuse a real one. */
const FAKE_KEY = /fake|example|dummy|placeholder/i
/** Real secrets mix letters and digits and are not short (code such as process.env.X has no digits). */
const looksReal = (value: string) =>
	value.length >= 12 && /\d/.test(value) && /[A-Za-z]/.test(value)

function hasCredential(line: string): boolean {
	for (const shape of KEY_SHAPES)
		for (const [key] of line.matchAll(shape)) if (!FAKE_KEY.test(key)) return true
	for (const [, raw = ""] of line.matchAll(SECRET_ASSIGNMENT)) {
		const value = raw.replace(/^["']|["']$/g, "")
		if (!NOT_A_SECRET.test(value) && looksReal(value)) return true
	}
	return false
}

const BINARY = /\.(png|jpe?g|webp|gif|ico|avif|woff2?|ttf|otf|pdf|mp4|webm|mov|zip|gz)$/i

export const DENYLIST: Denylist = {
	names: NAME_HASHES,
	deployments: DEPLOYMENT_HASHES,
	hosts: HOST_HASHES,
}

export const sha256 = (s: string) => createHash("sha256").update(s).digest("hex")

export function scanForLeaks(files: SourceFile[], denylist: Denylist = DENYLIST): Violation[] {
	const violations: Violation[] = []
	const cache = new Map<string, string>()
	const hash = (s: string) => {
		let h = cache.get(s)
		if (h === undefined) {
			h = sha256(s)
			cache.set(s, h)
		}
		return h
	}

	for (const { path, text } of files) {
		const lines = `${path}\n${text}`.split("\n")
		lines.forEach((line, i) => {
			const at = i === 0 ? undefined : i
			const flag = (rule: string, message: string) =>
				violations.push({ file: path, line: at, rule, message })

			if (!NAME_EXEMPT_FILES.has(path))
				for (const word of line.match(/[A-Za-z]+/g) ?? [])
					if (NATURAL_WORD.test(word) && denylist.names.has(hash(word.toLowerCase())))
						flag("family-name", "a family name. Use the fictional household from fixtures/.")

			for (const name of line.match(/[a-z]+-[a-z]+-\d+/g) ?? [])
				if (denylist.deployments.has(hash(name)))
					flag("deployment-name", "a real Convex deployment name.")

			if (/\b[a-z]+-[a-z]+-\d+\.convex\.(?:cloud|site)\b/.test(line))
				flag("deployment-host", "a concrete Convex deployment host. Use runtime config (ADR 0003).")

			for (const host of line.toLowerCase().match(/[a-z0-9-]+(?:\.[a-z0-9-]+)+/g) ?? [])
				if (denylist.hosts.has(hash(host))) flag("production-host", "the production API host.")

			if (hasCredential(line))
				flag(
					"credential",
					"a real-looking credential. Keep keys and secrets in an ignored .env file.",
				)

			for (const email of line.match(
				/[A-Za-z0-9._%+-]+@[A-Za-z][A-Za-z0-9-]*(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g,
			) ?? []) {
				const address = email.toLowerCase()
				const domain = address.slice(address.indexOf("@") + 1)
				if (!ALLOWED_ADDRESSES.has(address) && !ALLOWED_EMAIL_DOMAINS.test(domain))
					flag("email", "a real-looking email address. Use name@example.com.")
			}
		})
	}
	return violations
}

if (import.meta.main) {
	const hashArg = process.argv.indexOf("--hash")
	if (hashArg !== -1) {
		const word = process.argv[hashArg + 1]?.toLowerCase()
		if (!word) throw new Error("usage: bun scripts/leak-scan.ts --hash <word>")
		console.log(sha256(word))
		process.exit(0)
	}
	const files = readSources(listRepoFiles().filter((p) => !BINARY.test(p)))
	process.exit(report(`leak-scan (${files.length} files)`, scanForLeaks(files)))
}
