#!/usr/bin/env bun
// Reads .env files the way the Convex CLI does (it uses dotenv), so the guard sees exactly what the
// CLI would load: `export`, `NAME=value` and `NAME: value`, quotes, comments, last assignment wins.
// Values stay private: the CLI prints only NAMES, except for the few non-secret names below.
//
//   bun scripts/lib/dotenv-peek.ts set <file> NAME...   names among NAME... that hold a non-empty value
//   bun scripts/lib/dotenv-peek.ts get <file> NAME      the value of a non-secret NAME (or nothing)
import { existsSync, readFileSync } from "node:fs"

// dotenv's own line grammar (lib/main.js `LINE`, unchanged from 16.x to 17.x).
const LINE =
	/(?:^|^)\s*(?:export\s+)?([\w.-]+)(?:\s*=\s*?|:\s+?)(\s*'(?:\\'|[^'])*'|\s*"(?:\\"|[^"])*"|\s*`(?:\\`|[^`])*`|[^#\r\n]+)?\s*(?:#.*)?(?:$|$)/gm

/** Names whose values are not secrets and may be printed by `get`. */
const READABLE = new Set([
	"CONVEX_DEPLOYMENT",
	"NEXT_PUBLIC_CONVEX_URL",
	"CONVEX_URL",
	"CONVEX_SITE_URL",
])

export function parseDotenv(text: string): Record<string, string> {
	const out: Record<string, string> = {}
	for (const [, name = "", raw = ""] of text.replace(/\r\n?/g, "\n").matchAll(LINE)) {
		let value = raw.trim()
		const quote = value[0]
		value = value.replace(/^(['"`])([\s\S]*)\1$/gm, "$2")
		if (quote === '"') value = value.replace(/\\n/g, "\n").replace(/\\r/g, "\r")
		out[name] = value
	}
	return out
}

export function readDotenv(file: string): Record<string, string> {
	return existsSync(file) ? parseDotenv(readFileSync(file, "utf8")) : {}
}

if (import.meta.main) {
	const [command, file = "", ...names] = process.argv.slice(2)
	const env = readDotenv(file)
	if (command === "set") {
		for (const name of names) if (env[name]) console.log(name)
	} else if (command === "get" && names.length === 1 && READABLE.has(names[0] ?? "")) {
		console.log(env[names[0] ?? ""] ?? "")
	} else {
		console.error("usage: dotenv-peek.ts set <file> NAME... | get <file> <non-secret NAME>")
		process.exit(2)
	}
}
