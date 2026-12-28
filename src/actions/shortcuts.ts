// The app's one keyboard listener (AGENTS.md rule 13; scripts/check-boundaries.ts enforces it).
// Bindings come from the actions' `shortcut` fields, so a shortcut, a palette entry and an agent
// tool are the same action. A single key with no modifier fires only outside text fields, only on
// desktop, and only while shortcuts are on (Settings can turn them off); "mod+k" (⌘K or Ctrl+K)
// fires anywhere. Row and Cook keys fire only while their scope is active.
import type { Shortcut } from "./define"
import type { Registry } from "./registry"

export interface ShortcutBinding extends Shortcut {
	name: string
	/** The action applies only on some screens (it declares `available`). */
	conditional: boolean
}

/** The subset of KeyboardEvent the listener reads. */
export interface KeyLike {
	key: string
	metaKey: boolean
	ctrlKey: boolean
	altKey: boolean
	isComposing: boolean
	defaultPrevented: boolean
	target: unknown
	preventDefault(): void
}

interface KeyTarget {
	addEventListener(type: "keydown", listener: (event: KeyLike) => void): void
	removeEventListener(type: "keydown", listener: (event: KeyLike) => void): void
}

export interface ShortcutOptions {
	table: readonly ShortcutBinding[]
	/** The person's setting; single-key shortcuts only. */
	enabled(): boolean
	/** A desktop frame with a keyboard; phones get modified keys only. */
	desktop(): boolean
	activeScopes(): ReadonlySet<string>
	/** Whether the named action applies right now (the registry's `available`); omitted = always. */
	available?(name: string): boolean
	run(name: string): void
}

/**
 * Every action's binding. Two actions may share a key when one applies only on some screens (C is
 * Cook on an open recipe and "+" everywhere else): conditional bindings come first, so the narrower
 * action wins where it applies and steps aside elsewhere.
 */
export function shortcutTable(registry: Registry): ShortcutBinding[] {
	const all = registry
		.list()
		.flatMap((def) =>
			def.shortcut
				? [{ ...def.shortcut, name: def.name, conditional: def.available !== undefined }]
				: [],
		)
	return [...all.filter((b) => b.conditional), ...all.filter((b) => !b.conditional)]
}

function inTextField(target: unknown): boolean {
	if (!target || typeof target !== "object") return false
	const el = target as { tagName?: unknown; isContentEditable?: unknown }
	return (
		el.isContentEditable === true || ["INPUT", "TEXTAREA", "SELECT"].includes(String(el.tagName))
	)
}

/** A sign that this keyboard types with Alt held: "[" is Option+5 on a German Mac, and AltGr+8 (which
 *  says Ctrl and Alt) on a German PC. */
const typedWithAlt = (event: KeyLike) => !event.metaKey && /^[^\p{L}\p{N}\s]$/u.test(event.key)

function keyOf(event: KeyLike): string | null {
	if (event.altKey) return typedWithAlt(event) ? event.key : null
	const mod = event.metaKey || event.ctrlKey
	const key = event.key.length === 1 ? event.key.toLowerCase() : event.key
	return mod ? `mod+${key}` : key
}

export function matchShortcut(event: KeyLike, options: ShortcutOptions): ShortcutBinding | null {
	if (event.defaultPrevented || event.isComposing) return null
	const key = keyOf(event)
	if (!key) return null
	const modified = key.startsWith("mod+")
	if (!modified && (!options.enabled() || !options.desktop() || inTextField(event.target)))
		return null
	const scopes = options.activeScopes()
	const applies = (b: ShortcutBinding) => !b.conditional || (options.available?.(b.name) ?? true)
	return options.table.find((b) => b.key === key && scopes.has(b.scope) && applies(b)) ?? null
}

/** Listens for shortcut keys on `target` (the window); returns the function that stops it. */
export function installShortcuts(target: KeyTarget, options: ShortcutOptions): () => void {
	const onKey = (event: KeyLike) => {
		const binding = matchShortcut(event, options)
		if (!binding) return
		event.preventDefault()
		options.run(binding.name)
	}
	target.addEventListener("keydown", onKey)
	return () => target.removeEventListener("keydown", onKey)
}

/** Hears Escape before anything open does, and leaves it to do its work there; returns the function
 *  that stops it. For what goes away along with the thing Escape closes, like a button's name tip. */
export function beforeEscape(run: () => void): () => void {
	const onKey = (event: KeyboardEvent) => event.key === "Escape" && run()
	window.addEventListener("keydown", onKey, true)
	return () => window.removeEventListener("keydown", onKey, true)
}

/** What takes an Escape for itself: a menu, a list of choices, a sheet or a question over the page. */
const OPEN =
	":is([role=menu],[role=listbox],[role=dialog],[role=alertdialog]):not([hidden],[data-closed],[inert] *)"

const isOpen = () =>
	[...document.querySelectorAll(OPEN)].some((node) =>
		node.checkVisibility({ visibilityProperty: true }),
	)

/** Hears an Escape that nothing open over the page and no field took; returns the function that stops
 *  it. Looked up before anything hears the key: by the time it arrives here a menu has closed. */
export function lastEscape(run: () => void): () => void {
	let free = false
	const before = (event: KeyboardEvent) => {
		if (event.key === "Escape") free = !isOpen()
	}
	const last = (event: KeyboardEvent) => {
		if (event.key === "Escape" && free && !event.defaultPrevented && !event.isComposing) run()
	}
	window.addEventListener("keydown", before, true)
	window.addEventListener("keydown", last)
	return () => {
		window.removeEventListener("keydown", before, true)
		window.removeEventListener("keydown", last)
	}
}

export type Arrow = "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight"
const ARROWS: ReadonlySet<string> = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"])
/** What moves something of its own with the arrows. */
const STEERS =
	"video,audio,iframe,[role=tab],[role=radio],[role=slider],[role=spinbutton],[role=combobox]"

/** Hears an arrow that nothing open over the page, no field and no control took for itself; `run` says
 *  whether it did something with it, which keeps the page from scrolling. Returns the function that
 *  stops it. */
export function freeArrows(run: (arrow: Arrow, event: KeyboardEvent) => boolean): () => void {
	const onKey = (event: KeyboardEvent) => {
		if (!ARROWS.has(event.key) || event.defaultPrevented || event.isComposing) return
		if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
		if (inTextField(event.target) || (event.target as Element).closest?.(STEERS) || isOpen()) return
		if (run(event.key as Arrow, event)) event.preventDefault()
	}
	window.addEventListener("keydown", onKey)
	return () => window.removeEventListener("keydown", onKey)
}
