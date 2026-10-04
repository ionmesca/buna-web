// Every faked backend function, by Convex name. A domain package adds its handlers file here.
import type { FakeHandlers } from "../live-queries"
import { changeLogHandlers } from "./change-log"
import { chatHandlers } from "./chat"
import { cookHandlers } from "./cook"
import { householdHandlers } from "./household"
import { householdInviteHandlers } from "./household-invites"
import { libraryHandlers } from "./library"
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
	...sessionHandlers,
	...planHandlers,
	...recipeHandlers,
	...libraryHandlers,
	...libraryImportHandlers,
	...householdHandlers,
	...householdInviteHandlers,
	...settingsHandlers,
	...cookHandlers,
	...shoppingHandlers,
	...chatHandlers,
	...voiceHandlers,
}
