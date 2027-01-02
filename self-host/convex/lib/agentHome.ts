// What an agent's tools work with: the household as the key's person sees it, the app's own rules, and
// the words and checks the tools share.
import type { FakeDoc } from "../../../src/backend/fake/db"
import { fakeDomainError } from "../../../src/backend/fake/domain-error"
import type { FakeContext } from "../../../src/backend/fake/live-queries"
import type { AgentChange } from "./agentActivity"
import type { ObjectField } from "./toolInput"

export interface AgentHome {
	ctx: FakeContext
	/** Runs one of the app's rules as this person; it throws when the rule refuses. */
	rule(name: string, args: Record<string, unknown>): Record<string, unknown>
	/** What this call's changes are kept under, so they are undone together. */
	runId: string
	/** The name the key was given. */
	label: string
}

interface ToolWords<Args> {
	name: string
	title: string
	description: string
	input: ObjectField
	/** Only here to carry the type; nothing sets it. */
	args?: Args
}

export interface ReadTool<Args = never> extends ToolWords<Args> {
	read(home: AgentHome, args: Args): object
}

export interface WriteTool<Args = never> extends ToolWords<Args> {
	/** What it answers, and the line it leaves in Activity (none when nothing changed). */
	write(home: AgentHome, args: Args): { answer: object; change?: AgentChange }
	/** Hints for the client: it takes something away, or doing it twice changes nothing more. */
	destructive?: boolean
	idempotent?: boolean
}

export type AgentTool = ReadTool | WriteTool

export const MEALS = ["breakfast", "lunch", "dinner", "snack"] as const
export type MealType = (typeof MEALS)[number]

export const refuse = (code: string, message: string) => fakeDomainError(code, message)

/** A live row of one table by its id; a made-up, foreign or removed id is refused by name. */
export function rowOf(home: AgentHome, table: string, id: string, what: string): FakeDoc {
	const row = id.startsWith(`${table}_`) ? home.ctx.db.get(id) : null
	if (!row || [row.deletedAt, row.archivedAt, row.removedAt].some((gone) => gone !== undefined))
		throw refuse("not_found", `There is no ${what} ${id}. Read them again for their ids.`)
	return row
}

export const household = ({ ctx }: Pick<AgentHome, "ctx">): FakeDoc | undefined =>
	ctx.db.all("households")[0]

/** Today where the household lives, as the app last reported it; UTC before that. */
export function today(home: Pick<AgentHome, "ctx">): string {
	const now = home.ctx.now()
	const timeZone = household(home)?.timeZone
	try {
		if (typeof timeZone === "string") {
			const parts = new Intl.DateTimeFormat("en-US", {
				timeZone,
				year: "numeric",
				month: "2-digit",
				day: "2-digit",
			}).formatToParts(now)
			const part = (type: string) => parts.find((entry) => entry.type === type)?.value
			return `${part("year")}-${part("month")}-${part("day")}`
		}
	} catch {
		// An unknown time zone.
	}
	return new Date(now).toISOString().slice(0, 10)
}

export const addDays = (date: string, days: number) =>
	new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10)

/** A real day of the calendar ("2027-02-30" isn't one). */
export function checkDate(date: string): void {
	if (Number.isNaN(Date.parse(date)) || addDays(date, 0) !== date)
		throw refuse("invalid_input", `${date} isn't a date. Dates are YYYY-MM-DD.`)
}

const DAY = new Intl.DateTimeFormat("en-US", {
	weekday: "short",
	month: "short",
	day: "numeric",
	timeZone: "UTC",
})
/** "Tue, Jan 5", for the lines people read. */
export const dayName = (date: string) => DAY.format(Date.parse(date))
export const weekday = (date: string) =>
	new Date(date).toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" })

/** "1 meal", "3 meals". */
export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

/** "Dal", "Dal and rice", or "5 recipes" from three on. */
export function named(names: string[], many: string): string {
	return names.length > 2 ? `${names.length} ${many}` : names.join(" and ")
}
