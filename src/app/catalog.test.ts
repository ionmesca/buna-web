// The catalogue's contract (plan 1.8, ADR 0005): every action is well formed, and an action that
// takes a backend MCP tool's name does that tool's job with a compatible input, so a browser agent
// meets the words and shapes it already knows.
import { describe, expect, test } from "vitest"
import { ACTION_NAME, plusTilesOf } from "@/actions"
import { inputSchemaOf } from "@/actions/input-schema"
import { MCP_VOCABULARY, RETIRED_MCP_TOOLS } from "@/actions/mcp-vocabulary.gen"
import { catalog, registry } from "./catalog"

type Schema = {
	type?: string
	properties?: Record<string, { type?: unknown; description?: string }>
	required?: string[]
	additionalProperties?: boolean
}

const schemaOf = (def: (typeof catalog)[number]) => inputSchemaOf(def) as Schema

test("the registry holds every catalogued action once", () => {
	expect(registry.list().map((def) => def.name)).toEqual(catalog.map((def) => def.name))
	expect(new Set(catalog.map((def) => def.name)).size).toBe(catalog.length)
})

// Native's plus-menu contract (docs/design-system/components/plus-menu.md, PlusMenuPages.plan).
test("the Plan's + offers Add a meal, Plan ahead and Add a recipe, in that order", () => {
	const plan = catalog
		.flatMap((def) => plusTilesOf(def).filter((tile) => tile.room === "plan"))
		.sort((a, b) => a.order - b.order)
		.map((tile) => tile.label)
	expect(plan).toEqual(["Add a meal", "Plan ahead", "Add a recipe"])
})

test("the catalogue includes the two P0.3 sample actions", () => {
	expect(registry.get("toggle_shopping_item")).toBeDefined()
	expect(registry.get("undo_run")).toBeDefined()
})

describe.each(catalog.map((def) => [def.name, def] as const))("%s", (name, def) => {
	test("is a valid verb_noun name and not a retired MCP tool", () => {
		expect(name).toMatch(ACTION_NAME)
		expect(RETIRED_MCP_TOOLS).not.toContain(name)
	})

	test("has a sentence-case title and a 'Use when' description within limits", () => {
		expect(def.title).toMatch(/^[A-Z]/)
		expect(def.title.slice(1).replace(/\bBuna\b/g, ""), "sentence case").not.toMatch(/[A-Z]/)
		expect(def.title).not.toMatch(/[.!]$/)
		expect(def.title.length).toBeLessThanOrEqual(40)
		expect(def.description).toMatch(/^Use when /)
		expect(def.description.length).toBeLessThanOrEqual(500)
		for (const text of [def.title, def.description]) {
			expect(text).not.toContain("—")
			expect(text).not.toContain("...")
		}
	})

	test("exports a strict object input whose fields are described in at most 150 characters", () => {
		const schema = schemaOf(def)
		expect(schema.type).toBe("object")
		expect(schema.additionalProperties).toBe(false)
		for (const [field, property] of Object.entries(schema.properties ?? {})) {
			expect(property.description, `${field} has no description`).toBeTruthy()
			expect(property.description?.length ?? 0).toBeLessThanOrEqual(150)
		}
	})

	test("asks before a consequential or destructive write", () => {
		if (def.risk === "consequential-write" || def.risk === "destructive-write")
			expect(["undo", "dialog"]).toContain(def.confirm)
		if (def.effect !== "write") expect(def.risk).toBe("read")
	})

	const mcp = MCP_VOCABULARY[name]
	test.runIf(mcp !== undefined)("matches its MCP tool's phase, risk, idempotency and input", () => {
		if (!mcp) return
		expect(def.phase).toBe(mcp.phase)
		expect(def.risk).toBe(mcp.risk)
		if (def.idempotent !== "none") expect(mcp.idempotentHint).toBe(true)
		const web = schemaOf(def)
		const mcpProperties = (mcp.inputSchema.properties ?? {}) as Record<string, { type?: unknown }>
		for (const [field, property] of Object.entries(web.properties ?? {})) {
			expect(Object.keys(mcpProperties), `${field} is not an MCP input`).toContain(field)
			expect(property.type, `${field} type`).toEqual(mcpProperties[field]?.type)
		}
		for (const field of web.required ?? [])
			expect(mcp.inputSchema.required ?? [], `${field} is required on the web only`).toContain(
				field,
			)
	})
})

// A key may be shared only by actions that apply in different places: at most one of them may
// apply everywhere (no `available`), and the narrower ones win where they apply (C = Cook on an
// open recipe, "+" elsewhere).
test("shortcuts and + tiles are plain data and never collide", () => {
	const everywhere = new Set<string>()
	const tiles = new Set<string>()
	for (const def of catalog) {
		if (def.shortcut) {
			const key = `${def.shortcut.scope}:${def.shortcut.key}`
			if (def.available === undefined) {
				expect(everywhere.has(key), `${key} is taken`).toBe(false)
				everywhere.add(key)
			}
			expect(JSON.parse(JSON.stringify(def.shortcut))).toEqual(def.shortcut)
		}
		for (const plusTile of plusTilesOf(def)) {
			const tile = `${plusTile.room}:${plusTile.order}`
			expect(tiles.has(tile), `${tile} is taken`).toBe(false)
			tiles.add(tile)
			expect(JSON.parse(JSON.stringify(plusTile))).toEqual(plusTile)
		}
		// One door per room: a room never lists the same action twice.
		const rooms = plusTilesOf(def).map((tile) => tile.room)
		expect(new Set(rooms).size, `${def.name} has two doors in one room`).toBe(rooms.length)
	}
})

// A merge must not drop a domain: every `<domain>Actions` a domain index exports is catalogued.
test("every domain's actions are in the catalogue", async () => {
	const { readdirSync, readFileSync, existsSync } = await import("node:fs")
	const { join } = await import("node:path")
	const domains = join(import.meta.dirname, "..", "domains")
	const catalogSource = readFileSync(join(import.meta.dirname, "catalog.ts"), "utf8")
	const missing = readdirSync(domains).flatMap((domain) => {
		const index = ["index.ts", "index.tsx"]
			.map((file) => join(domains, domain, file))
			.find((path) => existsSync(path))
		if (!index) return []
		const lists = [...readFileSync(index, "utf8").matchAll(/^export const ([a-z]\w*Actions)\b/gm)]
		return lists.map((match) => match[1]).filter((name) => !catalogSource.includes(`...${name},`))
	})
	expect(missing).toEqual([])
})
