// The action layer's interface (ADR 0005): define actions, build the registry, run them. Domains
// import from here; src/app assembles the catalogue; the shell hosts acknowledgements, dialogs,
// the palette and the one shortcut listener.
export { type Ack, type AckSink, UNDO_ACTION } from "./acknowledge"
export {
	ACTION_NAME,
	type ActionContext,
	type ActionDef,
	type ActionHandler,
	type ActionResult,
	type ActionSource,
	type Done,
	defineAction,
	fromWrite,
	inputSchemaOf,
	type Phase,
	type PlusTile,
	plusTileIn,
	plusTilesOf,
	type Risk,
} from "./define"
export { type PaletteItem, paletteItems } from "./palette"
export { ActionsProvider, useRunAction, useRunner } from "./react"
export { createRegistry, type Registry } from "./registry"
export {
	type ConfirmRequest,
	createRunner,
	type Runner,
	type RunnerDeps,
	type UpdatedRun,
} from "./runner"
export {
	type Arrow,
	beforeEscape,
	freeArrows,
	installShortcuts,
	lastEscape,
	shortcutTable,
} from "./shortcuts"
export { toModelContextTools } from "./to-model-context-tool"
export { undoRun } from "./undo-run"
