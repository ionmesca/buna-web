// How this app's addresses carry values. The router reads each one as JSON where it can, and writes
// the address again from what it read. That changes what it cannot hold: a long number loses its last
// digits, `{"a": 1}` loses its space. An app that asks to connect must get its `state` back exactly as
// sent, so a value JSON would change stays the text it is.
import { parseSearchWith, stringifySearchWith } from "@tanstack/react-router"

function exactly(text: string): unknown {
	const value: unknown = JSON.parse(text)
	if (JSON.stringify(value) !== text) throw new SyntaxError("JSON would change this value")
	// The router quotes a text only when it would read as something else ("123"). Any other quotes
	// are the value's own.
	return typeof value === "string" && !reads(value) ? text : value
}

function reads(text: string): boolean {
	try {
		exactly(text)
		return true
	} catch {
		return false
	}
}

export const parseSearch = parseSearchWith(exactly)
export const stringifySearch = stringifySearchWith(JSON.stringify, exactly)

/** A value as the address spelled it; undefined when it is missing or given more than once. */
export function searchText(value: unknown): string | undefined {
	if (value === undefined || Array.isArray(value)) return undefined
	return typeof value === "string" ? value : JSON.stringify(value)
}
