// Onboarding's pure rules (no React, no backend): the sentence a person types about their table,
// read into people (ported from the v5 prototype's readHouse, plus lower-case lists), the title it
// earns, the people lines Buna keeps, the first plan's window, and which move the "Next 3 days"
// step makes next (plan 1.7a).
import type { KeepOffPick } from "./allergens"

export interface Person {
	name: string
	/** The person typing (the signed-in member). */
	you?: true
	/** One thing the sentence said about them ("Late on Thursdays"). */
	note?: string
}

export interface House {
	/** You first, then everyone named, in the order they were named. */
	people: Person[]
}

/** Capitalised words that are never a person: pronouns, function words, days, months, meals. */
const STOP = new Set(
	(
		"me i it its we you your my mine our ours us he she they them his her their also no not yes " +
		"the a an and or but so then if when while with without for from to at on in of by as is are was " +
		"were be just only plus also every each most some all both either usually often sometimes always " +
		"never mostly this that these those there here what who whom whose which how why kids kid children " +
		"family everyone everybody nobody anyone someone people house household home table dinner dinners " +
		"lunch breakfast meals meal cooking cook cooks tonight today tomorrow weekend weekends weekday " +
		"weekdays week night nights morning mornings evening evenings monday tuesday wednesday thursday " +
		"friday saturday sunday mondays tuesdays wednesdays thursdays fridays saturdays sundays mon tue wed " +
		"thu fri sat sun january february march april may june july august september october november " +
		"december hi hello ok okay thanks please sometimes"
	).split(" "),
)

/** Family titles. "Grandma Elena" is Elena; a title on its own ("Dad") is the name. */
const TITLES = new Set(
	"grandma granny gran nana nan grandmother grandpa grandad granddad grandfather gramps mum mom mama mother auntie aunt dad papa daddy father uncle".split(
		" ",
	),
)

const WORDS = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"]

/** "anna-lena" is Anna-Lena: each hyphenated part capitalised. */
const capitalise = (word: string) =>
	word
		.split("-")
		.map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
		.join("-")
const escapeRe = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
/** A whole word in any script: `\b` only knows ASCII, so "José" would end at "Jos". */
const wholeWord = (word: string) =>
	new RegExp(`(?<![\\p{L}\\p{M}])${escapeRe(word)}(?![\\p{L}\\p{M}])`, "iu")

function sentencesOf(text: string): string[] {
	return text
		.split(/(?<=[.!?])\s+|\n+/)
		.map((sentence) => sentence.trim())
		.filter(Boolean)
}

/** Capitalised words, in order, with "Grandma Elena" read as Elena. */
function capitalisedNames(text: string): string[] {
	const names: string[] = []
	// A capital, then lower case, accents and hyphenated parts included ("Élodie", "Anna-Lena").
	const re =
		/(?<![\p{L}\p{M}'’-])(\p{Lu}[\p{Ll}\p{M}]+(?:-\p{L}[\p{Ll}\p{M}]+)*)(?:['’]s)?(?![\p{L}\p{M}])/gu
	let previous: { word: string; title: boolean; end: number; added: boolean } | null = null
	for (let match = re.exec(text); match; match = re.exec(text)) {
		const word = match[1] ?? ""
		const lower = word.toLowerCase()
		if (STOP.has(lower)) {
			previous = null
			continue
		}
		const title = TITLES.has(lower)
		const gap = previous ? text.slice(previous.end, match.index) : ""
		if (previous?.title && !title && /^ +$/.test(gap)) {
			if (previous.added) names.splice(names.indexOf(previous.word), 1)
			if (!names.includes(word)) names.push(word)
			previous = null
			continue
		}
		const added = !names.includes(word)
		if (added) names.push(word)
		previous = { word, title, end: match.index + match[0].length, added }
	}
	return names
}

/** "me, sam and mia": single-word items of the first sentence's list, whatever their case. */
function listedNames(text: string): string[] {
	const first = sentencesOf(text)[0] ?? ""
	if (!/,|\band\b|&|\+/i.test(first)) return []
	return first
		.replace(/[.!?]+$/, "")
		.split(/,|\band\b|&|\+/i)
		.map((part) => part.trim())
		.filter((part) => /^\p{L}[\p{L}\p{M}'’-]*$/u.test(part) && !STOP.has(part.toLowerCase()))
		.map(capitalise)
}

/** One thing a sentence says about the one person it names ("Sam's late on Thursdays"). */
function noteFor(sentence: string, name: string, names: string[]): string | undefined {
	const hits = names.filter((other) => wholeWord(other).test(sentence))
	if (hits.length !== 1 || hits[0] !== name) return undefined
	const rest = sentence
		.replace(
			new RegExp(
				`^.*?(?<![\\p{L}\\p{M}])${escapeRe(name)}(?:['’]s| is| works| gets)?(?![\\p{L}\\p{M}])\\s*`,
				"iu",
			),
			"",
		)
		.replace(/[.!?]+$/, "")
		.replace(/^[\s,;:–-]+/, "")
		.trim()
	if (rest.length < 3 || wholeWord(name).test(rest)) return undefined
	return rest.charAt(0).toUpperCase() + rest.slice(1)
}

/** One sentence in, the table out: you, everyone named, and one note each when the text gives one. */
export function readHouse(text: string): House {
	const names: string[] = []
	for (const name of [...capitalisedNames(text), ...listedNames(text)])
		if (!names.some((known) => known.toLowerCase() === name.toLowerCase())) names.push(name)
	const people: Person[] = [{ name: "You", you: true }]
	const sentences = sentencesOf(text)
	for (const name of names) {
		const note = sentences.map((s) => noteFor(s, name, names)).find(Boolean)
		people.push(note ? { name, note } : { name })
	}
	return { people }
}

/** "Cooking for four": the table in words up to ten. A display title, so no period. */
export function tableTitle(count: number): string {
	return `Cooking for ${WORDS[count - 1] ?? String(count)}`
}

export interface SetUpInput {
	people: Array<{ name: string; note?: string }>
	keepOff: KeepOffPick[]
}

/**
 * What "Looks right" sends: "You" becomes the signed-in person's first name (Me when there is none),
 * a name typed twice is one person, and per-person picks follow the same names.
 */
export function toSetUpInput(house: House, ownerName: string, keepOff: KeepOffPick[]): SetUpInput {
	const me = ownerName.trim().split(/\s+/)[0] || "Me"
	const people: SetUpInput["people"] = []
	for (const person of house.people) {
		const name = person.you ? me : person.name
		if (people.some((known) => known.name.toLowerCase() === name.toLowerCase())) continue
		people.push(person.note ? { name, note: person.note } : { name })
	}
	return {
		people,
		keepOff: keepOff.map((pick) => (pick.who === "You" ? { ...pick, who: me } : pick)),
	}
}

/**
 * The text to append to the people document: a `## Name` section (its note under it) for each
 * person the doc does not hold yet; null when everyone is already there.
 */
export function peopleDocAppend(current: string, people: SetUpInput["people"]): string | null {
	const known = new Set(
		current
			.split("\n")
			.map((line) => /^## (.+)$/.exec(line.trim())?.[1]?.trim().toLowerCase())
			.filter(Boolean),
	)
	const sections = people
		.filter((person) => !known.has(person.name.toLowerCase()))
		.map((person) => (person.note ? `## ${person.name}\n${person.note}` : `## ${person.name}`))
	return sections.length > 0 ? sections.join("\n\n") : null
}

const pad = (n: number) => String(n).padStart(2, "0")

/** The first plan: three days from today in the person's own calendar (the backend accepts it). */
export function firstPlanWindow(now: Date): { fromDate: string; days: 3 } {
	return {
		fromDate: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
		days: 3,
	}
}

export interface PlanSources {
	householdRecipes: number
	/** Approved dinners in the instance's shared catalog. */
	catalogDinners: number
	/** The agent can search the web (so "Let Buna find some" can work). */
	webSearch: boolean
}

export type PlanMove =
	| { kind: "suggest" } // recipes exist and this visit has not asked yet: ask for cards
	| { kind: "cards" } // cards came back: Keep or leave out, then Plan my meals
	| { kind: "none_fit" } // asked, and nothing fits what the table keeps off
	| { kind: "bring" } // nothing to plan from: bring a few recipes

/**
 * The "Next 3 days" step's next move (plan 1.7a). A turn's cards are the truth once this visit has
 * asked; before that, an earlier empty turn says nothing about recipes brought since.
 */
export function nextPlanMove(state: {
	sources: PlanSources
	turn: { runId: string; cards: readonly unknown[] } | null
	asked: boolean
}): PlanMove {
	const { sources, turn, asked } = state
	if (turn && turn.cards.length > 0) return { kind: "cards" }
	const anything = sources.householdRecipes + sources.catalogDinners > 0
	if (asked && turn) return anything ? { kind: "none_fit" } : { kind: "bring" }
	return anything ? { kind: "suggest" } : { kind: "bring" }
}

export { ONBOARDING_STEPS, type OnboardingStep, stepperPosition } from "./status"
