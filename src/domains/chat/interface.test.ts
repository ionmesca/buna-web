// The shared draft (the room, the Ask panel and the "+" field type into one draft). It stays out of
// the interface: index.tsx may hold only metadata and lazy doors (scripts/check-dist.ts).
import { expect, test } from "vitest"
import { createChatDraft, handBack, sharedChatDraft } from "./draft"
import { handBackToDraft, seedAskDraft } from "./index"
import { enterChatScope, noteVoiceCall } from "./status"

test("one draft is shared: what one composer types, the other shows, until it is sent", () => {
	const draft = createChatDraft()
	const seen: string[] = []
	draft.subscribe(() => seen.push(draft.get()))
	draft.set("Plan the next three dinners")
	expect(draft.get()).toBe("Plan the next three dinners")
	draft.clear()
	expect(seen).toEqual(["Plan the next three dinners", ""])
})

function memoryStorage() {
	const store = new Map<string, string>()
	return {
		store,
		getItem: (key: string) => store.get(key) ?? null,
		setItem: (key: string, value: string) => void store.set(key, value),
		removeItem: (key: string) => void store.delete(key),
	}
}

const ana = { user: "users_ana", household: "households_kitchen" }

test("a draft is one person's in one household: a reload there brings it back, no one else sees it", () => {
	const storage = memoryStorage()
	createChatDraft(storage, ana).set("Something with squash")
	expect(createChatDraft(storage, ana).get()).toBe("Something with squash")
	expect(createChatDraft(storage, { ...ana, user: "users_chris" }).get()).toBe("")
	expect(createChatDraft(storage, { ...ana, household: "households_allotment" }).get()).toBe("")

	const draft = createChatDraft(storage, ana)
	draft.rescope({ ...ana, household: "households_allotment" }, false)
	expect(draft.get()).toBe("")
	draft.set("For the allotment")
	draft.rescope(null, false)
	expect(draft.get()).toBe("")
	draft.set("Typed while signed out")
	expect([...storage.store.values()]).not.toContain("Typed while signed out")
})

test("words typed before the person's household is known stay, kept for them; anyone else's go", () => {
	const storage = memoryStorage()
	const draft = createChatDraft(storage)
	draft.set("Quick question")
	draft.rescope(ana, true)
	expect(draft.get()).toBe("Quick question")
	expect(createChatDraft(storage, ana).get()).toBe("Quick question")
	const next = createChatDraft(storage)
	next.set("Someone else's question")
	next.rescope({ ...ana, user: "users_chris" }, false)
	expect(next.get()).toBe("")
})

test("a blocked storage keeps the draft in memory", () => {
	const blocked = {
		getItem: () => {
			throw new Error("blocked")
		},
		setItem: () => {
			throw new Error("blocked")
		},
		removeItem: () => {
			throw new Error("blocked")
		},
	}
	const draft = createChatDraft(blocked)
	draft.set("Still here")
	expect(draft.get()).toBe("Still here")
})

test("words a call heard but no request used come back to the draft, after anything typed", () => {
	const draft = createChatDraft()
	handBack(draft, " Remind me to buy ")
	expect(draft.get()).toBe("Remind me to buy")
	draft.set("Saturday is pasta, and ")
	handBack(draft, "add basil")
	expect(draft.get()).toBe("Saturday is pasta, and add basil")
	handBack(draft, "   ")
	expect(draft.get()).toBe("Saturday is pasta, and add basil")
})

test("words a call heard in one household never land in the next one's draft", async () => {
	const settled = () => new Promise((resolve) => setTimeout(resolve, 10))
	enterChatScope(ana)
	handBackToDraft("add basil")
	enterChatScope({ ...ana, household: "households_allotment" })
	await settled()
	expect(sharedChatDraft().get()).toBe("")
	handBackToDraft("add lemons")
	await settled()
	expect(sharedChatDraft().get()).toBe("add lemons")
})

test("a call that began in one household hands nothing to the next one's draft, even ending after the switch", async () => {
	const settled = () => new Promise((resolve) => setTimeout(resolve, 10))
	const kitchen = { ...ana, household: "households_kitchen_2" }
	enterChatScope(kitchen)
	sharedChatDraft().clear()
	noteVoiceCall("live")
	enterChatScope({ ...kitchen, household: "households_allotment_2" })
	handBackToDraft("Remind me to buy basil")
	noteVoiceCall("idle")
	await settled()
	expect(sharedChatDraft().get()).toBe("")
	// The next call, begun here, hands its words back as before.
	noteVoiceCall("live")
	handBackToDraft("add lemons")
	noteVoiceCall("idle")
	await settled()
	expect(sharedChatDraft().get()).toBe("add lemons")
})

test("a call that failed in one household and was retried in the next hands its new words back there", async () => {
	const settled = () => new Promise((resolve) => setTimeout(resolve, 10))
	const kitchen = { ...ana, household: "households_kitchen_3" }
	enterChatScope(kitchen)
	sharedChatDraft().clear()
	noteVoiceCall("connecting")
	noteVoiceCall("error")
	enterChatScope({ ...kitchen, household: "households_allotment_3" })
	noteVoiceCall("connecting")
	noteVoiceCall("live")
	handBackToDraft("add lemons")
	noteVoiceCall("idle")
	await settled()
	expect(sharedChatDraft().get()).toBe("add lemons")
})

test("words an Ask link seeds while Chat moves to another household stay out of that household's draft", async () => {
	const kitchen = { ...ana, household: "households_kitchen_4" }
	enterChatScope(kitchen)
	sharedChatDraft().clear()
	const seeding = seedAskDraft("What goes with the lentil soup?")
	enterChatScope({ ...kitchen, household: "households_allotment_4" })
	await seeding
	expect(sharedChatDraft().get()).toBe("")
	// Seeded where Chat still is, the words are typed in as before.
	await seedAskDraft("What goes with the lentil soup?")
	expect(sharedChatDraft().get()).toBe("What goes with the lentil soup?")
})
