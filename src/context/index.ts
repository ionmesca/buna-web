// Screen context's interface: a read-only store that screens publish into and actions (later the
// WebMCP read tools) read.
export { ScreenContextProvider, useScreenContext, useScreenContextStore } from "./react"
export {
	createScreenContext,
	type Json,
	type Phase,
	SCREEN_CONTEXT_LIMIT,
	type ScreenContextReader,
	type ScreenContextStore,
	type ScreenSnapshot,
} from "./screen-context"
