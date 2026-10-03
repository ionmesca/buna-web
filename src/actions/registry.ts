// The set of actions the app knows, by name. src/app/catalog.ts builds the one registry from every
// domain's definitions; tests build small ones.
import type { ActionDef, ActionInput } from "./define"

export interface Registry {
	get(name: string): ActionDef | undefined
	list(): readonly ActionDef[]
}

export function createRegistry(defs: ReadonlyArray<ActionDef<ActionInput>>): Registry {
	const byName = new Map<string, ActionDef>()
	for (const def of defs) {
		if (byName.has(def.name)) throw new Error(`Two actions are named "${def.name}"`)
		byName.set(def.name, def as ActionDef)
	}
	const all = Object.freeze([...byName.values()])
	return { get: (name) => byName.get(name), list: () => all }
}
