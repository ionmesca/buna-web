// Writes down what an agent knows of the people it cooks for. What somebody said stands; a guess is
// marked as one, never takes the place of something said, and a guessed allergy is only asked about.
import type { AgentHome } from "./agentHome"
import {
	addLine,
	EVERYONE,
	type Kitchen,
	linesOf,
	type Person,
	readSetting,
	type Setting,
	type Sure,
	safetyRules,
	same,
	userOf,
	writeLines,
	writeSetting,
} from "./kitchen"
import { rulesFrom, SOUNDS_LIKE_ALLERGY } from "./kitchenFood"

export const MOST = { people: 10, cantEat: 12, tastes: 12, dinners: 7, evenings: 7 } as const

export interface Facts {
	people?: Array<{ name: string; about?: string; you?: boolean; sure: Sure }>
	cantEat?: Array<{ who: string; what: string; sure: Sure }>
	nobodyElseAllergic?: boolean
	tastes?: Array<{ who?: string; text: string; sure: Sure }>
	weeknightMinutes?: { minutes: number; sure: Sure }
	servings?: { count: number; sure: Sure }
}
export interface NotDone {
	what: string
	why: string
}

/** A picture for each person, in the order they are handed out. */
const PICTURES = "sheep pig duck rabbit hen cow hedgehog snail squirrel toucan crab turtle".split(
	" ",
)

const GROUP =
	/^(us|we|(us |we )?all( of us)?|every(one|body)|(the |our )?(whole )?(household|family))$/i
const ME = /^(me|i|myself|you)$/i
const NOT_SAVED = "NOT SAVED. Send an allergy as cantEat."
const FULL = "The household's notes are full."

const clean = (text: string) =>
	text
		.replace(/\s*\(guess\)/gi, "")
		.replace(/\s+/g, " ")
		.trim()
/** A name as it stands before the colon of a line. */
const nameFrom = (text: string) => clean(text.replace(/[:()]/g, " ").replace(/^[\s-]+/, ""))
const firstName = (name: string) => name.split(" ")[0]

let made = 0
const newKey = (kind: string) => {
	made += 1
	return `${kind}_${made}${Math.random().toString(36).slice(2, 8)}`
}

const lineFor = (who: string, text: string | undefined, sure: Sure) =>
	`- ${who}${text ? `: ${text}` : ""}${sure === "guess" ? " (guess)" : ""}`

/** Writes the facts into the notes and `kitchen`, and answers what it couldn't. */
export function writeFacts(home: AgentHome, kitchen: Kitchen, facts: Facts): NotDone[] {
	const notDone: NotDone[] = []
	const { ctx } = home
	const userId = userOf(home)
	const ownName = firstName(nameFrom(String(ctx.db.get(userId)?.name ?? "")))

	const personFor = (name: string): Person | undefined => {
		const known = kitchen.people.find((person) => same(person.name, name))
		if (known) return known
		if (kitchen.people.length >= MOST.people) {
			notDone.push({ what: name, why: `There is room for ${MOST.people} people.` })
			return undefined
		}
		if (!addLine(home, "people", lineFor(name, undefined, "told"))) {
			notDone.push({ what: name, why: FULL })
			return undefined
		}
		const taken = kitchen.people.map(({ picture }) => picture)
		const person: Person = {
			key: newKey("person"),
			name,
			picture: PICTURES.find((picture) => !taken.includes(picture)) ?? PICTURES[0],
		}
		kitchen.people.push(person)
		return person
	}

	/** Puts a fact in the people note, in place of the line it corrects. */
	const writeFact = (kind: "about" | "taste", text: string, sure: Sure, person?: Person) => {
		const known = kitchen.facts.find(
			(fact) =>
				fact.kind === kind &&
				fact.who === person?.key &&
				(kind === "about" || same(fact.text, text)),
		)
		if (known && (sure === "guess" || (!known.guess && same(known.text, text)))) return
		if (!known && kind === "taste" && tastesIn(kitchen) >= MOST.tastes) {
			notDone.push({ what: text, why: `There is room for ${MOST.tastes} tastes.` })
			return
		}
		const line = lineFor(person?.name ?? "Everyone", text, sure)
		const old =
			known?.line ??
			(kind === "about" && person ? lineFor(person.name, undefined, "told") : undefined)
		const lines = linesOf(ctx, "people")
		const at = old === undefined ? -1 : lines.indexOf(old)
		const next = at < 0 ? [...lines, line] : lines.map((other, n) => (n === at ? line : other))
		if (!writeLines(home, "people", next)) {
			notDone.push({ what: text, why: FULL })
			return
		}
		kitchen.facts = [
			...kitchen.facts.filter((fact) => fact !== known),
			{
				key: known?.key ?? newKey(kind),
				kind,
				...(person ? { who: person.key } : {}),
				text,
				guess: sure === "guess",
				line,
			},
		]
	}

	for (const { name: said, about, you, sure } of facts.people ?? []) {
		const name = nameFrom(said)
		if (!name || GROUP.test(name)) continue
		const person = personFor(ME.test(name) ? ownName || "You" : name)
		if (!person) continue
		const isYou = you ?? same(firstName(name), ownName)
		if (isYou && !kitchen.people.some((other) => other.userId === userId)) person.userId = userId
		const text = clean(about ?? "")
		if (!text) continue
		if (SOUNDS_LIKE_ALLERGY.test(text)) notDone.push({ what: `${name}: ${text}`, why: NOT_SAVED })
		else writeFact("about", text, sure, person)
	}

	// The question about everyone's allergies has its answer; what this call assumes still waits.
	if (facts.nobodyElseAllergic) {
		kitchen.allergiesAsked = true
		kitchen.assumed = []
	}
	const me = kitchen.people.find((person) => person.userId === userId)?.name ?? (ownName || "You")
	const namesIn = (who: string): string[] => {
		if (GROUP.test(nameFrom(who))) return [EVERYONE]
		const names = who
			.split(/[,&+/]|\band\b/i)
			.map(nameFrom)
			.filter(Boolean)
		return [
			...new Set(names.map((name) => (GROUP.test(name) ? EVERYONE : ME.test(name) ? me : name))),
		]
	}
	for (const { who, what, sure } of facts.cantEat ?? []) {
		const names = namesIn(who)
		if (names.length === 0) notDone.push({ what, why: "NOT SAVED. Say who can't eat it." })
		for (const name of names) {
			// Written down even when there is no room for the person: a rule matters more than a card.
			const subject = name === EVERYONE ? EVERYONE : (personFor(name)?.name ?? name)
			for (const rule of rulesFrom(what)) writeRule(home, kitchen, subject, rule, sure, notDone)
		}
	}

	for (const { who, text: said, sure } of facts.tastes ?? []) {
		const text = clean(said)
		if (!text) continue
		if (SOUNDS_LIKE_ALLERGY.test(text)) {
			notDone.push({ what: text, why: NOT_SAVED })
			continue
		}
		const [name] = who ? namesIn(who) : [EVERYONE]
		const person = name && name !== EVERYONE ? personFor(name) : undefined
		if (person || !name || name === EVERYONE) writeFact("taste", text, sure, person)
	}

	const { weeknightMinutes, servings } = facts
	if (weeknightMinutes)
		writeAssumed(home, kitchen, "weeknight", weeknightMinutes.minutes, weeknightMinutes.sure)
	if (servings) writeAssumed(home, kitchen, "servings", servings.count, servings.sure)
	return notDone
}

const tastesIn = ({ facts }: Kitchen) => facts.filter(({ kind }) => kind === "taste").length

function writeRule(
	home: AgentHome,
	kitchen: Kitchen,
	who: string,
	rule: string,
	sure: Sure,
	notDone: NotDone[],
): void {
	const isIt = (other: { who: string; what: string }) =>
		same(other.who, who) && same(other.what, rule)
	if (sure === "guess") {
		const said = safetyRules(home.ctx).some((other) => isIt({ who: other.who, what: other.rule }))
		if (!said && !kitchen.assumed.some(isIt)) kitchen.assumed.push({ who, what: rule })
	} else if (addLine(home, "safety", `- ${who}: ${rule}`))
		kitchen.assumed = kitchen.assumed.filter((other) => !isIt(other))
	else
		notDone.push({
			what: `${who}: ${rule}`,
			why: "NOT SAVED, the safety note is full. Tell the person, and shorten it with update_context.",
		})
}

/** A guess fills an empty setting, or corrects an earlier guess that still stands. */
function writeAssumed(
	home: AgentHome,
	kitchen: Kitchen,
	name: Setting,
	value: number,
	sure: Sure,
): void {
	const now = readSetting(home, name)
	if (sure === "guess" && now !== undefined && now !== kitchen.guessed[name]) return
	writeSetting(home, name, value)
	kitchen.guessed = { ...kitchen.guessed, [name]: sure === "guess" ? value : undefined }
}
