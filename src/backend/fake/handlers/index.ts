// Every faked backend function, by Convex name. A domain package adds its handlers file here.
import type { FakeHandlers } from "../live-queries"
import { changeLogHandlers } from "./change-log"
import { householdHandlers } from "./household"
import { householdInviteHandlers } from "./household-invites"
import { onboardingHandlers } from "./onboarding"
import { onboardingContextHandlers } from "./onboarding-context"
import { sessionHandlers } from "./session"
import { settingsHandlers } from "./settings"
import { shoppingHandlers } from "./shopping"
import { voiceHandlers } from "./voice"

export const fakeHandlers: FakeHandlers = {
	...changeLogHandlers,
	...onboardingHandlers,
	...onboardingContextHandlers,
	...sessionHandlers,
	...householdHandlers,
	...householdInviteHandlers,
	...settingsHandlers,
	...shoppingHandlers,
	...voiceHandlers,
}
