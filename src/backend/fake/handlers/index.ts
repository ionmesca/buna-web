// Every faked backend function, by Convex name. A domain package adds its handlers file here.
import type { FakeHandlers } from "../live-queries"
import { changeLogHandlers } from "./change-log"
import { householdHandlers } from "./household"
import { householdInviteHandlers } from "./household-invites"
import { settingsHandlers } from "./settings"
import { shoppingHandlers } from "./shopping"
import { voiceHandlers } from "./voice"

export const fakeHandlers: FakeHandlers = {
	...changeLogHandlers,
	...householdHandlers,
	...householdInviteHandlers,
	...settingsHandlers,
	...shoppingHandlers,
	...voiceHandlers,
}
