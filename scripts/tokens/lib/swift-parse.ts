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

/** Every `static let name: <type> = <expression>` in a body, comments stripped. */
function letExpressions(body: string, type: string): Array<[string, string]> {
	const re = new RegExp(`static let (\\w+): ${type}\\s*=\\s*([^\\n]+)`, "g")
	return [...body.matchAll(re)].map((m) => [
		m[1] as string,
		(m[2] as string).replace(/\/\/.*$/, "").trim(),
	])
}

/** `static let x: CGFloat = 4` style numeric constants, in source order. Any constant of that type
 * whose value is not a plain literal fails, so `4 * 2` can never be read as 4. */
export function numericLets(body: string, type: string, expected: number, where: string) {
	const out: Record<string, number> = {}
	for (const [name, expr] of letExpressions(body, type)) {
		if (!/^\d+(\.\d+)?$/.test(expr))
			throw new ExtractError(`${where}.${name}: expected a literal, found "${expr}"`)
		out[name] = Number(expr)
	}
	const count = Object.keys(out).length
	if (count !== expected)
		throw new ExtractError(`${where}: expected ${expected} ${type} constants, found ${count}`)
	return out
}

/** Constants whose values are expressions over literals, `Enum.member` names from `scope` and
 * earlier constants of the same body (`Radius.card + tileGap`, `height / 2`). Only + - * / and
 * parentheses are understood; anything else fails extraction. */
export function resolvedLets(
	body: string,
	type: string,
	scope: Record<string, Record<string, number>>,
	where: string,
): Record<string, number> {
	const out: Record<string, number> = {}
	for (const [name, expr] of letExpressions(body, type)) {
		const arithmetic = expr.replace(
			/\b([A-Za-z_]\w*)(?:\.(\w+))?\b/g,
			(whole, a: string, b?: string) => {
				const value = b === undefined ? out[a] : scope[a]?.[b]
				if (value === undefined)
					throw new ExtractError(`${where}.${name}: cannot resolve "${whole}" in "${expr}"`)
				return String(value)
			},
		)
		if (!/^[\d.\s+\-*/()]+$/.test(arithmetic))
			throw new ExtractError(`${where}.${name}: unsupported expression "${expr}"`)
		out[name] = Number(new Function(`return (${arithmetic})`)())
	}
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
