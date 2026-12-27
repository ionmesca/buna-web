// What an agent's tool takes, written once as JSON Schema: the client reads it to know what to send,
// and `checkInput` holds what it sent to it. Only the few words of JSON Schema the tools use.

export interface Field {
	type: "string" | "integer" | "number" | "boolean" | "array" | "object" | ReadonlyArray<string>
	description?: string
	enum?: readonly string[]
	pattern?: string
	minLength?: number
	maxLength?: number
	minimum?: number
	maximum?: number
	items?: Field
	minItems?: number
	maxItems?: number
	properties?: Record<string, Field>
	required?: readonly string[]
	additionalProperties?: false
}

export interface ObjectField extends Field {
	type: "object"
	properties: Record<string, Field>
}

/** An object that takes these fields and no others. */
export const object = (
	properties: Record<string, Field>,
	required: readonly string[] = [],
	description?: string,
): ObjectField => ({
	type: "object",
	...(description ? { description } : {}),
	properties,
	...(required.length > 0 ? { required } : {}),
	additionalProperties: false,
})

export const list = (items: Field, maxItems: number, description?: string): Field => ({
	type: "array",
	...(description ? { description } : {}),
	items,
	minItems: 1,
	maxItems,
})

const typeOf = (value: unknown): string =>
	value === null ? "null" : Array.isArray(value) ? "array" : typeof value

function fits(type: string, value: unknown): boolean {
	if (type === "integer") return Number.isInteger(value)
	if (type === "number") return typeof value === "number" && Number.isFinite(value)
	return typeOf(value) === type
}

/** What is wrong with a value, in words an agent can act on; undefined when it fits. */
export function checkInput(field: Field, value: unknown, at = ""): string | undefined {
	const name = at || "What you send"
	const types = typeof field.type === "string" ? [field.type] : field.type
	if (!types.some((type) => fits(type, value))) return `${name} must be ${types.join(" or ")}.`
	if (typeof value === "string") return checkText(field, value, name)
	if (typeof value === "number") {
		const { minimum = Number.NEGATIVE_INFINITY, maximum = Number.POSITIVE_INFINITY } = field
		if (value < minimum || value > maximum) return `${name} must be ${minimum} to ${maximum}.`
	}
	if (Array.isArray(value)) return checkList(field, value, name)
	if (typeof value === "object" && value !== null)
		return checkObject(field, value as Record<string, unknown>, at)
	return undefined
}

function checkText(field: Field, value: string, name: string): string | undefined {
	if (field.enum && !field.enum.includes(value))
		return `${name} must be one of ${field.enum.join(", ")}.`
	if (value.trim().length < (field.minLength ?? 0)) return `${name} is empty.`
	if (value.length > (field.maxLength ?? 5000))
		return `${name} is longer than ${field.maxLength ?? 5000} characters.`
	if (field.pattern && !new RegExp(field.pattern).test(value))
		return `${name} doesn't look right${field.description ? `: ${field.description}` : "."}`
	return undefined
}

function checkList(field: Field, value: unknown[], name: string): string | undefined {
	const { minItems = 0, maxItems = 500, items } = field
	if (value.length < minItems || value.length > maxItems)
		return `${name} takes ${minItems} to ${maxItems} entries.`
	if (!items) return undefined
	for (const [index, entry] of value.entries()) {
		const wrong = checkInput(items, entry, `${name}[${index}]`)
		if (wrong) return wrong
	}
	return undefined
}

function checkObject(
	{ properties = {}, required = [] }: Field,
	value: Record<string, unknown>,
	at: string,
): string | undefined {
	const inside = (key: string) => (at ? `${at}.${key}` : key)
	const missing = required.find((key) => value[key] === undefined)
	if (missing) return `${inside(missing)} is missing.`
	for (const [key, entry] of Object.entries(value)) {
		if (!Object.hasOwn(properties, key))
			return `${at || "This tool"} takes no ${key}, only: ${Object.keys(properties).join(", ") || "nothing"}.`
		const wrong = entry === undefined ? undefined : checkInput(properties[key], entry, inside(key))
		if (wrong) return wrong
	}
	return undefined
}
