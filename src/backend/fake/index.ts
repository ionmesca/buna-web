// The test adapters (ADR 0004). Import from tests, stories and the no-backend demo only;
// .dependency-cruiser.cjs keeps them out of app code and scripts/check-dist.ts out of the build.
export { createFakeBillingLinks, type FakeBillingLinks } from "./billing"
export { createFakeClock, FAKE_NOW, type FakeClock } from "./clock"
export type { FakeDb, FakeDoc } from "./db"
export { fakeDomainError } from "./domain-error"
export {
	createFakeBackend,
	type FakeBackend,
	type FakeContext,
	type FakeHandler,
	type FakeHandlers,
} from "./FakeConvexClient"
export { FAKE_SIGN_IN_CODE } from "./fakeAuth"
export { fakeHandlers } from "./handlers"
export { createFakePhotos, type FakePhotos } from "./photos"
export { type ChatScript, createScriptedChat, sseTurn } from "./scriptedChat"
