// The action catalogue: every domain's actions, assembled once (ADR 0005). The registry built here is
// the one the runner, the palette, shortcuts, + tiles and the WebMCP bridge (webmcp.ts) read. Importing
// a domain's actions loads metadata only; each handler loads on first use.
// A new domain adds its `<domain>Actions` export here.
import { createRegistry, undoRun } from "@/actions"
import { chatActions } from "@/domains/chat"
import { cookActions } from "@/domains/cook"
import { householdActions } from "@/domains/household"
import { libraryActions } from "@/domains/library"
import { onboardingActions } from "@/domains/onboarding"
import { planActions } from "@/domains/plan"
import { recipeActions } from "@/domains/recipe"
import { sessionActions } from "@/domains/session"
import { settingsActions } from "@/domains/settings"
import { shoppingActions } from "@/domains/shopping"
import { voiceActions } from "@/domains/voice"
import { shellActions } from "@/shell/actions"

export const catalog = [
	undoRun,
	...chatActions,
	...cookActions,
	...householdActions,
	...libraryActions,
	...onboardingActions,
	...planActions,
	...recipeActions,
	...sessionActions,
	...settingsActions,
	...shellActions,
	...shoppingActions,
	...voiceActions,
] as const

export const registry = createRegistry(catalog)
