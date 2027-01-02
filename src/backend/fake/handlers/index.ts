// Every faked backend function, by Convex name. A domain package adds its handlers file here.
import type { FakeHandlers } from "../live-queries"
import { approvalHandlers } from "./approval"
import { changeLogHandlers } from "./change-log"
import { chatHandlers } from "./chat"
import { contextDocsHandlers } from "./context-docs"
import { cookHandlers } from "./cook"
import { householdHandlers } from "./household"
import { householdInviteHandlers } from "./household-invites"
import { kitchenHandlers } from "./kitchen"
import { libraryHandlers } from "./library"
import { libraryActivityHandlers } from "./library-activity"
import { libraryImportHandlers } from "./library-imports"
import { onboardingHandlers } from "./onboarding"
import { planHandlers } from "./plan"
import { recipeHandlers } from "./recipe"
import { sessionHandlers } from "./session"
import { settingsHandlers } from "./settings"
import { shoppingHandlers } from "./shopping"
import { voiceHandlers } from "./voice"

export const fakeHandlers: FakeHandlers = {
	...changeLogHandlers,
	...onboardingHandlers,
	...kitchenHandlers,
	...sessionHandlers,
	...approvalHandlers,
	...planHandlers,
	...recipeHandlers,
	...libraryHandlers,
	...libraryActivityHandlers,
	...libraryImportHandlers,
	...householdHandlers,
	...householdInviteHandlers,
	...contextDocsHandlers,
	...settingsHandlers,
	...cookHandlers,
	...shoppingHandlers,
	...chatHandlers,
	...voiceHandlers,
}
