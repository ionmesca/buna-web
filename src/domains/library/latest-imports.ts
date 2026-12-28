// Which import rows are still current. Its own file because the Library's reads ask it on the first
// load, and the rows' wording (rules.ts) only comes with the Imports screens.
import type { ImportJob } from "./types"

/** A link's identity across attempts: host without www, path without a trailing slash, no query. */
function linkKey(url: string): string {
	try {
		const parsed = new URL(url)
		const host = parsed.hostname.toLowerCase().replace(/^www\./, "")
		return host + parsed.pathname.replace(/\/+$/, "")
	} catch {
		return url
	}
}

/** Only the latest attempt at each link: a link tried again replaces its older rows, so a failure
 *  that a later import fixed (or repeated) does not keep asking for the person. Newest first. */
export function latestImports(jobs: ImportJob[]): ImportJob[] {
	const newest = [...jobs].sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0))
	const seen = new Set<string>()
	return newest.filter((job) => {
		if (!job.url) return true
		const key = linkKey(job.url)
		if (seen.has(key)) return false
		seen.add(key)
		return true
	})
}
