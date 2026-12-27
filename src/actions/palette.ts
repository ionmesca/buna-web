// What the command palette offers: actions that are available here and run with no further input
// (an action that needs an id runs from its row, its menu or an agent instead), less those a screen
// runs for itself (`palette: false`). The shell renders
// them with cmdk, grouped by phase; picking one runs it as source "palette".
import { safeParse } from "zod/mini"
import type { ScreenContextReader } from "@/context/screen-context"
import type { Phase } from "./define"
import type { Registry } from "./registry"

export interface PaletteItem {
	name: string
	title: string
	phase: Phase
	shortcut?: string
}

export function paletteItems(
	registry: Registry,
	{ screen, query }: { screen: ScreenContextReader; query: string },
): PaletteItem[] {
	const words = query.toLowerCase().split(/\s+/).filter(Boolean)
	return registry
		.list()
		.filter((def) => {
			if (def.palette === false) return false
			if (def.available && !def.available({ screen })) return false
			if (!safeParse(def.input, {}).success) return false
			const title = def.title.toLowerCase()
			return words.every((word) => title.includes(word))
		})
		.map((def) => {
			const item: PaletteItem = { name: def.name, title: def.title, phase: def.phase }
			if (def.shortcut) item.shortcut = def.shortcut.key
			return item
		})
}
