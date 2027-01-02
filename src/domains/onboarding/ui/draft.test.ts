// The onboarding draft in the tab's session: one per signed-in person, gone an hour after onboarding ends.
import { expect, test, vi } from "vitest"
import { createDraftStore, type OnboardingDraft } from "./draft"

function memoryStorage(): Storage {
	const items = new Map<string, string>()
	return {
		get length() {
			return items.size
		},
		clear: () => items.clear(),
		getItem: (key) => items.get(key) ?? null,
		key: (index) => [...items.keys()][index] ?? null,
		removeItem: (key) => void items.delete(key),
		setItem: (key, value) => void items.set(key, value),
	}
}

const NOTHING: OnboardingDraft = {
	agent: null,
	before: null,
	connections: null,
	sent: false,
	names: "",
	given: {},
	answered: [],
	chosen: null,
	anyway: [],
	planned: null,
	asked: null,
	doneAt: null,
}

test("a reload in the same tab keeps where this person was", () => {
	const storage = memoryStorage()
	const said: Partial<OnboardingDraft> = {
		agent: "buna",
		names: "and Mia",
		given: { Nuts: ["you", "c2"] },
		answered: ["leo: no fish"],
		chosen: ["a"],
		anyway: ["a|Leo|fish"],
		planned: { runId: "r1", keys: ["a"], keepsTo: "no nuts" },
		asked: { id: "q1", keys: ["b"], leaveOut: ["c"], keepsTo: "" },
	}
	createDraftStore(storage, undefined, "user_ana").update(said)
	expect(createDraftStore(storage, undefined, "user_ana").get()).toEqual({ ...NOTHING, ...said })
})

test("someone else signing in on the same tab starts from nothing", () => {
	const storage = memoryStorage()
	createDraftStore(storage, undefined, "user_ana").update({ agent: "claude", sent: true })
	expect(createDraftStore(storage, undefined, "user_ben").get()).toEqual(NOTHING)
})

test("a draft that is broken, or from another version, is forgotten rather than trusted", () => {
	const storage = memoryStorage()
	storage.setItem("buna.onboarding:user_ana", "{not json")
	expect(createDraftStore(storage, undefined, "user_ana").get()).toEqual(NOTHING)
	storage.setItem(
		"buna.onboarding:user_ana",
		'{"agent":"somebody","chosen":"a","planned":{},"names":7,"given":{"Nuts":"Leo"},"cantEat":{"Leo":["Nuts"]},"asked":{"id":"q1"}}',
	)
	expect(createDraftStore(storage, undefined, "user_ana").get()).toEqual(NOTHING)
})

test("back within the hour, the dinners it planned are known, to be replaced; later it starts fresh", () => {
	const storage = memoryStorage()
	const store = createDraftStore(storage, undefined, "user_ana")
	store.update({
		agent: "claude",
		chosen: ["a"],
		planned: { runId: "r1", keys: ["a"], keepsTo: "" },
	})
	store.finish()
	const back = createDraftStore(storage, undefined, "user_ana")
	// The Plan may have changed since: the same dishes are planned again, not taken as planned.
	expect(back.get()).toMatchObject({ chosen: ["a"], planned: { runId: "r1", keys: null } })

	vi.useFakeTimers({ now: Date.now() + 61 * 60_000 })
	expect(createDraftStore(storage, undefined, "user_ana").get()).toEqual(NOTHING)
	back.update({ chosen: ["b"] })
	expect(createDraftStore(storage, undefined, "user_ana").get().chosen).toEqual(["b"])
	vi.useRealTimers()
})
