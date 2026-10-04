// Every faked backend function, by Convex name. A domain package adds its handlers file here.
import type { FakeHandlers } from "../live-queries"
import { changeLogHandlers } from "./change-log"
import { shoppingHandlers } from "./shopping"
import { voiceHandlers } from "./voice"

export const fakeHandlers: FakeHandlers = {
	...changeLogHandlers,
	...shoppingHandlers,
	...voiceHandlers,
}
