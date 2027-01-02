// The no-backend demo (VITE_FAKE_BACKEND=1, dev and stories only): the fictional household signed in
// as Ana (who claimed this self-hosted install), months into using Buna (fixtures/household/demo), a
// scripted chat model whose turns persist and undo like the backend's, and the real clock.
// `?demo=` opens it in another state (SCENES), kept for the tab. Never in a production build.
import { HOUSEHOLD, seedHousehold } from "../../../fixtures/household"
import {
	type Allowance,
	landPack,
	landPlus,
	seedBillingStatus,
	spendAllowance,
} from "../../../fixtures/household/billing"
import { scriptedTurns } from "../../../fixtures/household/chat"
import { seedDemoHousehold } from "../../../fixtures/household/demo"
import { demoAnswers } from "../../../fixtures/household/demo/answers"
import { seedManyRecipes } from "../../../fixtures/household/demo/many"
import { seedOne, seedWorst } from "../../../fixtures/household/demo/worst"
import {
	connectAgent,
	onlyAna,
	pickedAgent,
	seedStarters,
	suggestDinners,
} from "../../../fixtures/household/first-kitchen"
import { withListOfDinners } from "../../../fixtures/household/first-list"
import { pickerRecipeFakes } from "../../../fixtures/household/plan"
import { seedClaimedInstance, seedDeviceCode } from "../../../fixtures/household/session"
import { dayOf } from "../../lib/days"
import { realClock } from "../clock"
import { observeConnection } from "../query"
import type { BackendRuntime } from "../seams"
import { createFakeBillingLinks } from "./billing"
import { createFakeBackend } from "./FakeConvexClient"
import { createFakeAuth } from "./fakeAuth"
import { fakeHandlers } from "./handlers"
import { createFakeImportFiles } from "./import-files"
import { createFakePhotos } from "./photos"
import { createScriptedChat } from "./scriptedChat"

const DEMO_PASSWORD = "demo-password"
/** How long the demo's payment takes to reach the backend. */
const LANDS_AFTER_MS = 3000
/** How long the made-up agent of `new` takes to connect and set up. */
const ANSWERS_AFTER_MS = 5000

/** full: the household as it is. new: signed up a moment ago, nothing in it, and an agent that answers.
 *  door: the same evening a moment earlier, at the sign-in page; any address gets in with 123456. tonight:
 *  nothing is planned after today. imports: with an import in every state. empty: nothing in it yet.
 *  errors: each room's main reads fail. slow: each answer takes four seconds. offline: the
 *  connection drops once the page is up. many: about 150 recipes, for judging speed. worst: the same
 *  household with the least kind data a real one could have. one: one of everything. free, plus: the
 *  household on Buna's hosted plans. */
const SCENES = [
	"full",
	"new",
	"door",
	"tonight",
	"imports",
	"empty",
	"errors",
	"slow",
	"offline",
	"many",
	"worst",
	"one",
	"free",
	"plus",
] as const
export type Scene = (typeof SCENES)[number]

const isScene = (value: string | null): value is Scene => SCENES.some((scene) => scene === value)

function sceneFromUrl(): Scene {
	const asked = new URLSearchParams(window.location.search).get("demo")
	if (isScene(asked)) sessionStorage.setItem("buna.demo", asked)
	const kept = sessionStorage.getItem("buna.demo")
	return isScene(kept) ? kept : "full"
}

/** The app draws the last answers it kept on this device while it loads (../memory.ts). Those of
 *  another scene are not this one's, and `slow` is there to show the loading they would hide. */
function forgetOtherScenes(scene: Scene) {
	const keptFrom = localStorage.getItem("buna.demo.screens")
	if (keptFrom !== scene || scene === "slow")
		for (const key of Object.keys(localStorage))
			if (key.startsWith("buna.screens")) localStorage.removeItem(key)
	localStorage.setItem("buna.demo.screens", scene)
}

/** What each room reads first; the household and the session still answer, so the shell stands. */
const ROOM_READS = [
	"mealSlots:listUpcomingCalendar",
	"mealSlots:listCalendarHistory",
	"shoppingLists:getActiveListByHousehold",
	"pantryItems:listItems",
	"recipes:cards",
	"recipes:getBySlug",
	"collections:list",
	"collections:members",
	"importJobs:getVisibleJobs",
	"activityEvents:list",
	"agent/chat:listMessages",
	"agent/sessions:listSessions",
	"householdMembers:listHouseholdMembers",
	"bearerAuth:listMyConnectionTokens",
]

/** The demo's world in one scene. Stories mount it with no latency (fixtures/household/demo-world). */
export function createDemo(
	scene: Scene,
	latencyMs = scene === "slow" ? 4000 : 120,
	usedUp?: Allowance,
) {
	// The Plan's picker reads stand in until the Library's own recipe fakes are here; theirs win.
	const handlers = { ...pickerRecipeFakes, ...fakeHandlers }
	const fresh = scene === "new" || scene === "door"
	const fake = createFakeBackend({
		latencyMs,
		handlers: fresh ? withListOfDinners(handlers) : handlers,
	})
	const household = seedHousehold(fake.db)
	if (fresh || scene === "tonight") {
		fake.db.insert("instance", { edition: "cloud" })
		seedBillingStatus(fake.db, household, "free", Date.now())
	} else seedClaimedInstance(fake.db, household, { now: Date.now() })
	if (fresh) {
		onlyAna(fake.db, household)
		seedStarters(fake.db)
	} else if (scene === "one") seedOne(fake.db, household, Date.now())
	else if (scene !== "empty")
		seedDemoHousehold(fake.db, household, Date.now(), {
			everyImport: scene === "imports",
		})
	if (scene === "tonight") {
		const today = dayOf(Date.now())
		for (const slot of fake.db.all("mealSlots"))
			if (String(slot.date) > today) fake.db.delete(slot._id)
	}
	if (scene === "worst") seedWorst(fake.db, household, Date.now())
	if (scene === "many") seedManyRecipes(fake.db, household.householdId)
	seedDeviceCode(fake.db, Date.now())
	// A plain error, as a crash on the server arrives, so each room says it in its own words.
	if (scene === "errors")
		for (const name of ROOM_READS) fake.failQuery(name, new Error("Server Error"))
	if (scene === "offline") setTimeout(() => fake.setConnection("disconnected"), 3000)
	if (scene === "free" || scene === "plus") {
		seedBillingStatus(fake.db, household, scene, Date.now())
		if (usedUp) spendAllowance(fake.db, usedUp)
		if (usedUp === "messages")
			fake.db.insert("chatStatus", {
				enabled: true,
				entitlement: { allowed: false, reason: "quota_exceeded" },
			})
	}
	const ana = HOUSEHOLD.members[0]
	const runtime: BackendRuntime = {
		mode: "fake",
		client: fake.client,
		auth: createFakeAuth({
			users: [{ email: ana.email, password: DEMO_PASSWORD, name: ana.name }],
			...(scene === "door" ? { anyoneIs: ana.email } : { signedInAs: ana.email }),
		}),
		chat: createScriptedChat(scriptedTurns(fake.client, demoAnswers(fake.db, Date.now), true), {
			paced: true,
			photos: createFakePhotos(fake.db),
		}),
		billing: createFakeBillingLinks({ origin: window.location.origin }),
		importFiles: createFakeImportFiles(fake.db),
		clock: realClock,
		connection: observeConnection(fake.client, { clock: realClock }),
		appOrigins: [],
	}
	return { fake, runtime }
}

/** The talk of an hour ago is over: Chat opens as it does most evenings, and History has that talk. */
function endTodaysTalk({ db }: ReturnType<typeof createFakeBackend>) {
	for (const sitting of db.all("agentSessions"))
		if (sitting.filedAt === undefined) db.patch(sitting._id, { expiresAt: Date.now() - 1 })
}

/** A few seconds after a message for an agent is copied, a made-up one has done what it says: connected and
 *  set the kitchen up, or suggested the next dinners. Nothing leaves the page. */
function answerMessages(fake: ReturnType<typeof createFakeBackend>) {
	const copy = navigator.clipboard?.writeText.bind(navigator.clipboard)
	if (!copy) return
	navigator.clipboard.writeText = async (text) => {
		await copy(text)
		const connects = text.startsWith("Connect Buna")
		if (!connects && !text.startsWith("Plan our dinners")) return
		setTimeout(() => {
			const ctx = { db: fake.db, now: Date.now }
			if (connects) connectAgent(ctx, pickedAgent())
			else suggestDinners(ctx, dayOf(Date.now()))
			fake.refresh()
		}, ANSWERS_AFTER_MS)
	}
}

export function createDemoRuntime(): BackendRuntime {
	const scene = sceneFromUrl()
	forgetOtherScenes(scene)
	// `?demo=plus&limit=messages`: the Plan page as a person sent there by a used-up month sees it.
	const asked = new URLSearchParams(window.location.search)
	const limit = asked.get("limit")
	const usedUp =
		limit === "messages" || limit === "imports" || limit === "recipes" ? limit : undefined
	const { fake, runtime } = createDemo(scene, undefined, usedUp)
	// One that runs out of messages has just been talking.
	if (usedUp !== "messages") endTodaysTalk(fake)
	if (scene === "new" || scene === "door" || scene === "tonight") answerMessages(fake)
	// Back from checkout: the provider tells the backend a moment after the person is here.
	const checkout = asked.get("checkout")
	if (checkout === "pack_success")
		setTimeout(() => {
			landPack(fake.db)
			fake.refresh()
		}, LANDS_AFTER_MS)
	if (scene === "free" && checkout === "success")
		setTimeout(() => {
			landPlus(fake.db)
			fake.refresh()
			sessionStorage.setItem("buna.demo", "plus")
		}, LANDS_AFTER_MS)
	return runtime
}
