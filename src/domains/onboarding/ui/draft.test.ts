// The onboarding draft in the tab's session: one per signed-in person, gone an hour after onboarding ends.
import { expect, test, vi } from "vitest"
import { NOTHING_SAID } from "../table"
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
	sent: false,
	...NOTHING_SAID,
	seated: false,
	saving: false,
	answered: [],
	chosen: null,
	anyway: [],
	planned: null,
	asked: null,
	doneAt: null,
}

test("a reload in the same tab keeps what this person said, the word in the field too", () => {
	const storage = memoryStorage()
	const said: Partial<OnboardingDraft> = {
		agent: "buna",
		names: "and Mia",
		guests: [
			{ key: "seat-1", name: "Sam" },
			{ key: "seat-2", name: "Tom", card: "c9" },
		],
		gone: ["c4"],
		seated: true,
		answered: ["leo: no fish"],
		chosen: ["a"],
		anyway: ["a"],
		planned: { runId: "r1", keys: ["a"] },
		called: { c3: "Sammy" },
		asked: { id: "q1", keys: ["b"], leaveOut: ["c"] },
	}
	const typed = { who: "seat-1", foods: ["Kiwi"] }
	createDraftStore(storage, undefined, "user_ana").update({
		...said,
		cantEat: { "seat-1": { Nuts: true } },
		typed,
		// What was on its way is not known to have arrived.
		saving: true,
	})
	expect(createDraftStore(storage, undefined, "user_ana").get()).toEqual({
		...NOTHING,
		...said,
		cantEat: { "seat-1": { Nuts: true, Kiwi: true } },
	})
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
		'{"agent":"somebody","chosen":"a","planned":{},"called":{"leo":1},"guests":[{"key":"x"}],"people":"Sam","asked":{"id":"q1"}}',
	)
	expect(createDraftStore(storage, undefined, "user_ana").get()).toEqual(NOTHING)
})

test("back within the hour, the dinners it planned are known, to be replaced; later it starts fresh", () => {
	const storage = memoryStorage()
	const store = createDraftStore(storage, undefined, "user_ana")
	store.update({ agent: "claude", chosen: ["a"], planned: { runId: "r1", keys: ["a"] } })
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
