// Puts public/trouble.js on the page, in the builds that ask for it (VITE_BUNA_TROUBLE=on), and tells it
// which backend to write to: always the one this build talks to. First on the page, so that it runs
// before the app does. docs/decisions/2027-01-02-noticing-when-it-breaks.md
import type { HtmlTagDescriptor, Plugin } from "vite"
import { upstreamFrom } from "../../api/auth.ts"

export function troubleTags(env: Record<string, string | undefined>): HtmlTagDescriptor[] {
	const site = env.VITE_BUNA_TROUBLE === "on" ? upstreamFrom(env) : null
	if (!site) return []
	return [
		{
			tag: "script",
			attrs: { defer: true, src: "/trouble.js", "data-to": `${site}/web/trouble` },
			injectTo: "head-prepend",
		},
	]
}

export function troubleTag(): Plugin {
	let env: Record<string, string> = {}
	return {
		name: "buna:trouble-tag",
		apply: "build",
		configResolved(config) {
			env = config.env
		},
		transformIndexHtml: () => troubleTags(env),
	}
}
