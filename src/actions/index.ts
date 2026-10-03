// The action layer's interface (ADR 0005): define actions, build the registry, run them. Domains
// import from here; src/app assembles the catalogue; the shell hosts acknowledgements and dialogs.
export { type Ack, type AckSink, UNDO_ACTION } from "./acknowledge"
export {
	type ActionContext,
	type ActionDef,
	type ActionHandler,
	type ActionSource,
	type Done,
	defineAction,
	fromWrite,
} from "./define"
export { createRegistry, type Registry } from "./registry"
export { type ActionResult, createRunner, type Runner, type RunnerDeps } from "./runner"
export { undoRun } from "./undo-run"
