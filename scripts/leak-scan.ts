// Keeps private data out of an open-source repo (AGENTS.md › Safety). Fails `bun run check`.
//
// Scans every tracked or new file (and its path) for:
//   - any concrete Convex deployment host  (<adjective>-<animal>-<n>.convex.cloud/.site)
//   - real email addresses                 (anything outside the example/test domains below)
//   - credentials                          (known key prefixes anywhere; NAME_TOKEN=value style
//                                            assignments whose value looks real, not a placeholder)
//   - the maintainers' denylist            (a few names, deployment names and a host: keyed entries in
//                                            lib/denylist.ts, checked only where the key is set)
import { type Denylist, KEY_NAME, openDenylist } from "./lib/denylist.ts"
import { listRepoFiles, readSources, report, type SourceFile, type Violation } from "./lib/repo.ts"

/**
 * Files skipped by the name rule: LICENSE carries the copyright holder (it mirrors the backend
 * repo's LICENSE); bun.lock is package metadata whose base64 hashes spell short words by chance.
 */
const NAME_EXEMPT_FILES = new Set(["LICENSE", "bun.lock"])
/** Natural casing only (lemon, Lemon, LEMON): mixed-case runs like "LeMoN" come from hashes and base64. */
const NATURAL_WORD = /^([A-Z]?[a-z]+|[A-Z]+)$/
/** Names in code: robinId, getRobin, RobinCard. One-letter parts mean a hash, not a name. */
const JOINED_WORDS = /^([a-z]{2,}|[A-Z][a-z]+)([A-Z][a-z]+)+$/
/** The words of a run of letters to check: the run itself, or its parts when it is camelCase. */
function wordsOf(run: string): string[] {
	if (NATURAL_WORD.test(run)) return [run]
	return JOINED_WORDS.test(run) ? (run.match(/[A-Z]?[a-z]+/g) ?? []) : []
}

const ALLOWED_EMAIL_DOMAINS = /(^|\.)(example\.(com|org|net)|example|test|invalid|localhost)$/
const ALLOWED_ADDRESSES = new Set([
	"reviewer@heybuna.com", // the backend's documented local reviewer identity (reviewer.ts)
	"support@heybuna.com", // the public support address (SECURITY.md)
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
	/\b[A-Z][A-Z0-9_]*(?:SECRET|TOKEN|PASSWORD|PASSWD|API_KEY|PRIVATE_KEY|DEPLOY_KEY|DENYLIST_KEY|ADMIN_KEY|ACCESS_KEY)[A-Z0-9_]*(?:\s*=\s*|:\s+)("[^"]*"|'[^']*'|[^\s"'#;&|),}]+)/g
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

/** Without a denylist (no key: outside contributors, fork CI) only the public rules run. */
export function scanForLeaks(files: SourceFile[], denylist?: Denylist): Violation[] {
	const violations: Violation[] = []
	const cache = new Map<string, string>()
	const denied = (list: "names" | "deployments" | "hosts", value: string) => {
		if (!denylist) return false
		let digest = cache.get(value)
		if (digest === undefined) {
			digest = denylist.digest(value)
			cache.set(value, digest)
		}
		return denylist[list].has(digest)
	}

	for (const { path, text } of files) {
		const lines = `${path}\n${text}`.split("\n")
		lines.forEach((line, i) => {
			const at = i === 0 ? undefined : i
			const flag = (rule: string, message: string) =>
				violations.push({ file: path, line: at, rule, message })

			if (!NAME_EXEMPT_FILES.has(path))
				for (const word of (line.match(/[A-Za-z]+/g) ?? []).flatMap(wordsOf))
					if (denied("names", word.toLowerCase()))
						flag("private-name", "a private name. Use the fictional household from fixtures/.")

			for (const name of line.match(/[a-z]+-[a-z]+-\d+/g) ?? [])
				if (denied("deployments", name)) flag("deployment-name", "a real Convex deployment name.")

			if (/\b[a-z]+-[a-z]+-\d+\.convex\.(?:cloud|site)\b/.test(line))
				flag("deployment-host", "a concrete Convex deployment host. Use runtime config (ADR 0003).")

			for (const host of line.toLowerCase().match(/[a-z0-9-]+(?:\.[a-z0-9-]+)+/g) ?? [])
				if (denied("hosts", host)) flag("production-host", "the production API host.")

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

/** Every file with its text; a picture has none, but its path can hold a name too. */
export function filesToScan(paths: string[]): SourceFile[] {
	return [
		...readSources(paths.filter((path) => !BINARY.test(path))),
		...paths.filter((path) => BINARY.test(path)).map((path) => ({ path, text: "" })),
	]
}

if (import.meta.main) {
	const denylist = openDenylist()
	// CI sets this where the key must be there (.github/workflows/ci.yml): a scan without it fails.
	const keyExpected = process.env.BUNA_DENYLIST_EXPECTED === "true"
	if (!denylist) {
		const skipped = `leak-scan: private names, deployment names and hosts not checked: ${KEY_NAME} is not set`
		console.log(
			keyExpected
				? `::error::${skipped}. Add it as a repository secret (docs/maintaining.md)`
				: `${skipped} (expected for contributors; maintainers: docs/maintaining.md)`,
		)
	}
	const files = filesToScan(listRepoFiles())
	const failed = report(`leak-scan (${files.length} files)`, scanForLeaks(files, denylist))
	process.exit(!denylist && keyExpected ? 1 : failed)
}
