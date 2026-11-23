// Edge parse for the household's side of a recipe: its cook-log page (`cookLogs:listCookLogs`) and
// the compact pantry (`pantryItems:listItems`) the "still need" count matches against. Tolerant: an
// unreadable row costs that row only (native CookLogsDTO / PantryListDTO).
import { z } from "zod/mini"

const str = z.catch(z.optional(z.string()), undefined)
const num = z.catch(z.optional(z.number()), undefined)
const opt = <T extends z.ZodMiniType>(schema: T) => z.catch(z.optional(schema), undefined)

export interface CookLogEvent {
	id: string
	eventType?: string
	occurredAt?: number
	sentiment: "up" | "down" | "none"
	note?: string
}

const sentimentOf = (value: unknown) =>
	value === "up" || value === "down" ? value : ("none" as const)

const event = z.pipe(
	z.looseObject({
		_id: z.string(),
		eventType: str,
		occurredAt: num,
		sentiment: str,
		note: str,
		metadata: z.optional(z.unknown()),
	}),
	z.transform(
		(e): CookLogEvent => ({
			id: e._id,
			eventType: e.eventType,
			occurredAt: e.occurredAt,
			// A feedback event says it at the top; a Library cook keeps it in metadata.
			sentiment: sentimentOf(
				e.sentiment ??
					(typeof e.metadata === "object" && e.metadata !== null
						? (e.metadata as { sentiment?: unknown }).sentiment
						: undefined),
			),
			note: e.note?.trim() || undefined,
		}),
	),
)

/** The cook-log page; an unreadable event costs that row only. */
export const cookLogsSchema = z.pipe(
	z.catch(z.looseObject({ events: z.catch(z.array(z.unknown()), []) }), { events: [] }),
	z.transform(({ events }) =>
		events.flatMap((raw) => {
			const parsed = event.safeParse(raw)
			return parsed.success ? [parsed.data] : []
		}),
	),
)

export interface PantryEntry {
	name: string
	ingredientId?: string
}

const pantryItem = z.looseObject({
	name: str,
	displayName: str,
	ingredientId: str,
	ingredientVisual: opt(z.looseObject({ displayName: str })),
})

/** The pantry as the "still need" match reads it: a name and the taxonomy link. */
export const pantryEntriesSchema = z.pipe(
	z.catch(z.looseObject({ items: z.catch(z.array(z.unknown()), []) }), { items: [] }),
	z.transform(({ items }) =>
		items.flatMap((raw): PantryEntry[] => {
			const parsed = pantryItem.safeParse(raw)
			if (!parsed.success) return []
			const p = parsed.data
			const name = p.ingredientVisual?.displayName || p.displayName || p.name
			return name ? [{ name, ingredientId: p.ingredientId }] : []
		}),
	),
)
