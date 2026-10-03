// Anchored readers for the native Swift sources the token extractor needs. Each reader asserts the
// exact count it expects, so a native refactor fails extraction loudly instead of returning partial
// data (plan 1.10). Pure: takes source text, returns values.

export class ExtractError extends Error {}

/** The body of `enum <name> { … }` (brace-matched), or throws. */
export function enumBody(source: string, name: string): string {
	const start = source.search(new RegExp(`\\benum ${name}\\b[^{]*\\{`))
	if (start < 0) throw new ExtractError(`enum ${name} not found`)
	const open = source.indexOf("{", start)
	let depth = 0
	for (let i = open; i < source.length; i++) {
		if (source[i] === "{") depth++
		else if (source[i] === "}") {
			depth--
			if (depth === 0) return source.slice(open + 1, i)
		}
	}
	throw new ExtractError(`enum ${name} is not closed`)
}

/** `static let x: CGFloat = 4` style numeric constants, in source order. */
export function numericLets(body: string, type: string, expected: number, where: string) {
	const re = new RegExp(`static let (\\w+): ${type}\\s*=\\s*([\\d.]+)`, "g")
	const out: Record<string, number> = {}
	for (const m of body.matchAll(re)) out[m[1] as string] = Number(m[2])
	const count = Object.keys(out).length
	if (count !== expected)
		throw new ExtractError(`${where}: expected ${expected} ${type} constants, found ${count}`)
	return out
}

/** `static let progress = Animation.spring(response: 0.44, dampingFraction: 0.9)` */
export function springLets(body: string, expected: number, where: string) {
	const re =
		/static let (\w+) = Animation\.spring\(response: ([\d.]+), dampingFraction: ([\d.]+)\)/g
	const out: Record<string, { response: number; dampingFraction: number }> = {}
	for (const m of body.matchAll(re))
		out[m[1] as string] = { response: Number(m[2]), dampingFraction: Number(m[3]) }
	const count = Object.keys(out).length
	if (count !== expected)
		throw new ExtractError(`${where}: expected ${expected} springs, found ${count}`)
	return out
}

/** Swift `Color` aliases: `static let appX = appY` and `static let appX = Color("Asset")`. */
export function colorAliases(source: string) {
	const assets: Record<string, string> = {}
	const aliases: Record<string, string> = {}
	for (const m of source.matchAll(/static let (app\w+)\s*=\s*Color\("(\w+)"\)/g))
		assets[m[1] as string] = m[2] as string
	for (const m of source.matchAll(/static let (app\w+)\s*=\s*(app\w+)\b/g))
		aliases[m[1] as string] = m[2] as string
	return { assets, aliases }
}

/** One number captured by `pattern` (first group), asserting it occurs exactly once. */
export function one(source: string, pattern: RegExp, where: string): number {
	const matches = [
		...source.matchAll(new RegExp(pattern.source, `${pattern.flags.replace("g", "")}g`)),
	]
	if (matches.length !== 1)
		throw new ExtractError(`${where}: expected one match of ${pattern}, found ${matches.length}`)
	return Number(matches[0]?.[1])
}

/** `case .a, .b: 17` arms of a computed property switch inside `var <name>: <T> {`. */
export function switchArms(body: string, property: string): Record<string, string> {
	const start = body.search(new RegExp(`var ${property}: [\\w.]+ \\{`))
	if (start < 0) throw new ExtractError(`AppFont.${property} not found`)
	const open = body.indexOf("{", start)
	let depth = 0
	let end = open
	for (let i = open; i < body.length; i++) {
		if (body[i] === "{") depth++
		else if (body[i] === "}") {
			depth--
			if (depth === 0) {
				end = i
				break
			}
		}
	}
	const block = body.slice(open + 1, end)
	const out: Record<string, string> = {}
	for (const m of block.matchAll(/case ((?:\.\w+(?:,\s*)?)+):\s*([^\n]+)/g)) {
		for (const name of (m[1] as string).split(","))
			out[name.trim().slice(1)] = (m[2] as string).trim()
	}
	const fallback = block.match(/default:\s*([^\n]+)/)
	if (fallback) out.default = (fallback[1] as string).trim()
	return out
}
