// The sentence a person types about who eats with them, read into people: names, whatever their case,
// and those only called what they are to them ("my husband and our two kids"). Pure: no React.
export interface Person {
	name: string
	/** The person typing (the signed-in member). */
	you?: true
}

/** Capitalised words that are never a person: pronouns, function words, days, months, meals. */
const STOP = new Set(
	(
		"me i it its we you your my mine our ours us he she they them his her their also no not yes " +
		"the a an and or but so then if when while with without for from to at on in of by as is are was " +
		"were be just only plus also every each most some all both either usually often sometimes always " +
		"never mostly this that these those there here what who whom whose which how why kids kid children " +
		"child family everyone everybody nobody anyone someone people house household home table dinner " +
		"dinners lunch breakfast meals meal cooking cook cooks tonight today tomorrow weekend weekends " +
		"weekday weekdays week night nights morning mornings evening evenings monday tuesday wednesday " +
		"thursday friday saturday sunday mondays tuesdays wednesdays thursdays fridays saturdays sundays " +
		"mon tue wed thu fri sat sun january february march april may june july august september october " +
		"november december hi hello ok okay thanks please two three four five six"
	).split(" "),
)

/** What one person is to another. On its own it is the name; before a name ("Grandma Elena", "my husband
 *  Tom") the name is. */
const ROLES = new Set(
	(
		"grandma granny gran nana nan oma grandmother grandpa grandad granddad grandfather gramps opa mum " +
		"mom mama mother auntie aunt dad papa daddy father uncle husband wife partner fiancé fiancée " +
		"boyfriend girlfriend son daughter brother sister nephew niece cousin baby toddler flatmate " +
		"roommate housemate lodger nanny"
	).split(" "),
)

/** More than one, and what each of them is called. */
const SEVERAL: Record<string, string> = {
	kids: "Kid",
	children: "Kid",
	twins: "Kid",
	boys: "Boy",
	girls: "Girl",
	sons: "Son",
	daughters: "Daughter",
	parents: "Parent",
	grandparents: "Grandparent",
	flatmates: "Flatmate",
	roommates: "Roommate",
	housemates: "Housemate",
	kid: "Kid",
	child: "Kid",
	boy: "Boy",
	girl: "Girl",
}
const NUMBERS = ["", "one", "two", "three", "four", "five", "six"]

const LETTER = "[\\p{L}\\p{M}]"
/** A whole word, wherever it stands; what follows an apostrophe or a hyphen is still the word before. */
const word = (pattern: string, flags = "giu") =>
	new RegExp(`(?<![\\p{L}\\p{M}'’-])(${pattern})(?:['’]s)?(?!${LETTER})`, flags)

interface Found {
	name: string
	at: number
	end: number
}

/** "anna-lena" is Anna-Lena: each hyphenated part capitalised. */
const capitalise = (text: string) =>
	text
		.split("-")
		.map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
		.join("-")

const matches = (text: string, pattern: RegExp): Found[] =>
	[...text.matchAll(pattern)].map((match) => ({
		name: String(match[1]),
		at: match.index,
		end: match.index + match[0].length,
	}))

const overlaps = (a: Found, b: Found) => a.at < b.end && b.at < a.end

/** Names that are known already, as they are written, two words or not. */
const knownNames = (text: string, known: readonly string[]): Found[] =>
	[...known]
		.sort((a, b) => b.length - a.length)
		.flatMap((name) =>
			matches(text, word(name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))).map((found) => ({
				...found,
				name,
			})),
		)

/** Words with a capital, accents and hyphenated parts included ("Élodie", "Anna-Lena"). */
const capitalisedNames = (text: string): Found[] =>
	matches(text, word("\\p{Lu}[\\p{Ll}\\p{M}]+(?:-\\p{L}[\\p{Ll}\\p{M}]+)*", "gu"))

/** "me, sam and mia": the single words of the first sentence's list, whatever their case. */
function listedNames(text: string): Found[] {
	const first = /^.*?(?:[.!?](?=\s|$)|\n|$)/su.exec(text.trimStart())?.[0] ?? ""
	const from = text.length - text.trimStart().length
	if (!/,|\band\b|&|\+/i.test(first)) return []
	const names: Found[] = []
	let at = from
	for (const part of first.split(/(,|\band\b|&|\+)/i)) {
		const name = part.replace(/[.!?]+\s*$/, "").trim()
		const start = at + part.indexOf(name)
		if (/^\p{L}[\p{L}\p{M}'’-]*$/u.test(name))
			names.push({ name: capitalise(name), at: start, end: start + name.length })
		at += part.length
	}
	return names
}

/** The names said right after `end`: "the kids, Noah and Ida", "two girls (Noah, Ida)". */
function namesAfter(text: string, end: number, names: readonly Found[]): number {
	let count = 0
	let from = end
	for (const name of names) {
		if (name.at < from) continue
		const between =
			count === 0 ? /^\s*(?:[,:(]|are|called|named)?\s*$/i : /^\s*(?:,|and|&|\+)*\s*$/i
		if (!between.test(text.slice(from, name.at).replace(/,\s*and\s*$/i, ","))) break
		count += 1
		from = name.end
	}
	return count
}

/** "my husband", "our two kids": those nobody named. */
function unnamed(text: string, names: readonly Found[]): Found[] {
	const ones = matches(text, word(`(?:${[...ROLES].join("|")})(?:-in-law)?`)).filter(
		({ end }) =>
			!names.some(
				(name) =>
					name.at >= end && /^\s*(?:is|called|named|\()?\s*$/i.test(text.slice(end, name.at)),
			),
	)
	const pattern = `(?:(\\d|${NUMBERS.slice(1).join("|")})\\s+(?:\\p{L}+\\s+)?)?(${Object.keys(SEVERAL).join("|")})`
	const many = [...text.matchAll(word(pattern))].flatMap((match): Found[] => {
		const said = String(match[3]).toLowerCase()
		const number = match[2]?.toLowerCase()
		const count = number
			? Number(number) || NUMBERS.indexOf(number)
			: said.endsWith("s") || said === "children"
				? 2
				: 1
		const end = match.index + match[0].length
		const missing = Math.max(0, count - namesAfter(text, end, names))
		// "the kids, Noah": nobody said how many, so the names are all of them.
		if (!number && missing < count) return []
		return Array.from({ length: Math.min(missing, 8) }, (_, index) => ({
			name: missing === 1 ? String(SEVERAL[said]) : `${SEVERAL[said]} ${index + 1}`,
			at: match.index,
			end,
		}))
	})
	const called = (role: string) => role.charAt(0).toUpperCase() + role.slice(1).toLowerCase()
	return [...ones.map((one) => ({ ...one, name: called(one.name) })), ...many]
}

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()

/**
 * One sentence in, everyone out: you first, then those it names, in their order. Your own name (`me`)
 * is you; `known` are the people already here, as they are written.
 */
export function readPeople(text: string, me = "", known: readonly string[] = []): Person[] {
	const isRole = (name: string) => ROLES.has(name.toLowerCase().replace(/-in-law$/, ""))
	const names: Found[] = []
	for (const found of [
		...knownNames(text, known),
		...capitalisedNames(text),
		...listedNames(text),
	]) {
		if (names.some((name) => overlaps(name, found))) continue
		const said = found.name.toLowerCase()
		const isNoName = STOP.has(said) || isRole(said) || Object.hasOwn(SEVERAL, said)
		if (isNoName && !known.includes(found.name)) continue
		names.push(found)
	}
	names.sort((a, b) => a.at - b.at)
	const others = [
		...names,
		...unnamed(text, names).filter((role) => !names.some((n) => overlaps(n, role))),
	]
		.sort((a, b) => a.at - b.at)
		.map(({ name }) => name)
		.filter((name, index, all) => !same(name, me) && all.findIndex((n) => same(n, name)) === index)
	return [{ name: me || "You", you: true }, ...others.map((name) => ({ name }))]
}

/** The people here as the sentence somebody could have typed: "Tom, Noah and Ida". */
export const sentenceOf = (names: readonly string[]): string =>
	names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`
