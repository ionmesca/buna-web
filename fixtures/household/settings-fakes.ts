// What Settings tests and shots run on: the registry's fakes (S1's session functions and S10's
// household functions are both registered now, on one caller convention, the `fakeSession` row)
// plus the one read the app frame needs that nobody registers yet: S2's
// `agent/onboarding:getState`, which the session gate asks. It comes from S1's test fakes, so the
// two packages' worlds answer it the same way. Test and shots only; never registered.
import type { FakeHandlers } from "../../src/backend/fake"
import { fakeHandlers } from "../../src/backend/fake"
import { sessionReadFakes } from "./session"

const { "agent/onboarding:getState": onboardingState } = sessionReadFakes
if (!onboardingState) throw new Error("S1's test fakes no longer answer agent/onboarding:getState")

export const settingsWorldHandlers: FakeHandlers = {
	...fakeHandlers,
	"agent/onboarding:getState": onboardingState,
}
