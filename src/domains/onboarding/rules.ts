// Onboarding's pure rules (no React, no backend): the sentence a person types about who eats, read into
// people (ported from the v5 prototype's readHouse, plus lower-case lists), what Buna's own two
// questions save, and today's date.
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

/** "anna-lena" is Anna-Lena: each hyphenated part capitalised. */
const capitalise = (word: string) =>
	word
		.split("-")
		.map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
		.join("-")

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

/** One sentence in, everyone out: you first, then those it names, in their order. */
export function readPeople(text: string): Person[] {
	const names: string[] = []
	for (const name of [...capitalisedNames(text), ...listedNames(text)])
		if (!names.some((known) => known.toLowerCase() === name.toLowerCase())) names.push(name)
	return [{ name: "You", you: true }, ...names.map((name) => ({ name }))]
}

export const EVERYONE = "Everyone"
/** The foods most often off the table; anything else is typed. The words the backend's own allergy
 *  check knows. */
export const FOODS = ["Shellfish", "Nuts", "Milk", "Eggs", "Gluten", "Fish"] as const

/** What each person, or everyone, can't eat, by the name on the page. */
export type CantEat = Readonly<Record<string, readonly string[]>>

export function toggled(foods: readonly string[], food: string): string[] {
	return foods.includes(food) ? foods.filter((each) => each !== food) : [...foods, food]
}

/** "coriander, kiwi" as two foods, each with a capital, none twice. */
export function typedFoods(text: string): string[] {
	const foods = text
		.split(",")
		.map((part) => part.trim().replace(/\s+/g, " "))
		.filter(Boolean)
		.map((food) => food.charAt(0).toUpperCase() + food.slice(1))
	return [...new Set(foods)]
}

/** The chips on view: the six, then what somebody typed. */
export function foodsOnView(cantEat: readonly string[]): string[] {
	return [...FOODS, ...cantEat.filter((food) => !(FOODS as readonly string[]).includes(food))]
}

/**
 * What Buna's two questions save: "You" is the signed-in person's first name (Me when there is none), a
 * name typed twice is one person, and what everyone can't eat is on each of them.
 */
export function toSetUp(people: readonly Person[], cantEat: CantEat, owner: string) {
	const me = owner.trim().split(/\s+/)[0] || "Me"
	const out: Array<{ name: string; cantEat: string[] }> = []
	for (const person of people) {
		const name = person.you ? me : person.name
		if (out.some((known) => known.name.toLowerCase() === name.toLowerCase())) continue
		const foods = [...(cantEat[EVERYONE] ?? []), ...(cantEat[person.name] ?? [])]
		out.push({ name, cantEat: [...new Set(foods)] })
	}
	return { people: out }
}

const pad = (n: number) => String(n).padStart(2, "0")

/** Today in the person's own calendar, YYYY-MM-DD. */
export const localDate = (now: Date) =>
	`${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`

export { ONBOARDING_STEPS, type OnboardingStep } from "./status"
