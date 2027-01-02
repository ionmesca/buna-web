// Chat's surfaces in real Chromium on the fake backend (fixtures/household/chat-world.ts): the
// seeded thread, a turn from Enter to Undone, Stop, the gates, what it opens on, Use, links
// and the composer. With VITE_S8_SHOTS=<dir> it also writes the component shots for review.
import "@/design-system/styles/app.css"
import {
	createMemoryHistory,
	createRootRoute,
	createRoute,
	createRouter,
	RouterProvider,
} from "@tanstack/react-router"
import { type ReactNode, useEffect, useState } from "react"
import { describe, expect, test } from "vitest"
import { page, userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import { api, type ChatTransport, type ChatTurnEnd } from "@/backend"
import { recordChatTurn } from "@/backend/fake/handlers/chat"
import { ReceiptStrip } from "@/design-system/components/ReceiptStrip"
import { dayOf } from "@/lib/days"
import { HOUSEHOLD } from "../../../../fixtures/household"
import { suggestToday } from "../../../../fixtures/household/chat"
import {
	type ChatWorld,
	type ChatWorldOptions,
	chatWorld,
} from "../../../../fixtures/household/chat-world"
import { sharedChatDraft } from "../draft"
import { ChatScope } from "../index"
import { forgetReceipts, openReceipt, useReceiptStrip } from "../receipt-strip"
import type { ChatRow } from "../rows"
import { boundChatStore } from "../session"
import { enterChatScope } from "../status"
import { ChatRoomActions } from "./ChatRoom"
import { ChatSurface } from "./ChatSurface"
import { Gate } from "./Empty"
import { ResultCard } from "./Results"
import { Thread } from "./Thread"
import type { ChatActs } from "./use-chat"

const SHOTS = import.meta.env.VITE_S8_SHOTS as string | undefined

async function mount(options: ChatWorldOptions = {}, node?: ReactNode) {
	// Each test starts clean: no one's Chat from an earlier test, no strip handed over.
	enterChatScope(null)
	localStorage.clear()
	forgetReceipts()
	const world = chatWorld(options)
	const screen = await render(
		world.wrap(
			<div className="flex h-[760px] w-[390px] flex-col bg-background text-label-primary">
				{node ?? <ChatSurface frame="panel" />}
			</div>,
		),
	)
	await world.settle()
	return { world, screen }
}

/** How far Chat's composer reaches up the viewport, as published for voice's capsule. */
const clearance = () =>
	getComputedStyle(document.documentElement).getPropertyValue("--chat-composer-clear")

/** What the thread last read out to a screen reader. */
const announced = () => document.querySelector("p[aria-live]")?.textContent ?? ""

/** The conversation, not the screen-reader announcement beside it. */
const conversation = () => page.getByRole("list", { name: "Conversation" })
/** Words in the conversation (a screen reader's "Buna, " or "You, " leads them, so not exact). */
const said = (text: string) =>
	conversation().getByText(new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")))

/** Lets entrances and colour changes land (the dots and the caret loop forever, so not those). */
const settledMotion = () =>
	Promise.all(
		document
			.getAnimations()
			.filter((a) => a.effect?.getTiming().iterations !== Number.POSITIVE_INFINITY)
			.map((a) => a.finished.catch(() => undefined)),
	)

async function shot(name: string) {
	if (!SHOTS) return
	for (const theme of ["light", "dark"] as const) {
		document.documentElement.dataset.theme = theme
		await settledMotion()
		await page.screenshot({ path: `${SHOTS}/component-${name}-${theme}.png` })
	}
	document.documentElement.dataset.theme = "light"
}

/** A model that starts a reply and then never finishes, until Stop (or a sign-out) aborts it. */
function endlessTransport(onAbort?: () => void): ChatTransport {
	return {
		async send(request, { onEvent, signal }) {
			const ids = { runId: `run_${request.clientTurnId}`, clientTurnId: request.clientTurnId }
			onEvent({ type: "start" })
			onEvent({ type: "turn", ...ids })
			onEvent({ type: "reasoning", id: "r0", delta: "Friday is open." })
			onEvent({ type: "text", id: "t0", delta: "Friday could be lentil curry, or" })
			return new Promise<ChatTurnEnd>((resolve) =>
				signal?.addEventListener("abort", () => {
					onAbort?.()
					resolve({ status: "aborted", sent: true })
				}),
			)
		},
	}
}

/** The panel at "/", inside a router, so a tapped receipt really moves to its room. */
function routed(node: ReactNode) {
	const root = createRootRoute()
	const routes = ["/", "/shopping", "/plan", "/settings/keys"].map((path) =>
		createRoute({
			getParentRoute: () => root,
			path,
			component: () => (path === "/" ? node : <p>{path}</p>),
		}),
	)
	const history = createMemoryHistory({ initialEntries: ["/"] })
	return { history, router: createRouter({ routeTree: root.addChildren(routes), history }) }
}

/** What Plan draws as the first row of its list (S3 owns the room; this is the contract). */
function PlanStrip() {
	const strip = useReceiptStrip("plan")
	return strip ? <ReceiptStrip key={strip.id} {...strip} /> : null
}

describe("Chat", () => {
	test("the seeded thread: bubbles, flat replies read as Buna, one Undo per run", async () => {
		await mount()
		await expect.element(said("Basil is on the list for Saturday.")).toBeVisible()
		const reply = said("Basil is on the list for Saturday.").element()
		expect(reply.textContent).toBe("Buna, Basil is on the list for Saturday.")
		await expect.poll(() => page.getByRole("button", { name: "Undo" }).elements().length).toBe(2)
		await expect
			.element(page.getByText("What should we have for dinner Thursday?"))
			.not.toBeInTheDocument()
		expect(announced(), "history is not read out").toBe("")
		expect(clearance()).toMatch(/^calc\(\d+px \+ 0px\)$/)
		await shot("thread")
	})

	test("Enter sends; the reply streams in with its receipt; Undo becomes Undone", async () => {
		const change = {
			kind: "add_shopping_items",
			operation: "add",
			shoppingItems: [{ name: "milk" }],
		}
		const { world } = await mount({
			replies: [{ reply: "Milk is on the list.", changes: [change] }],
		})
		const field = page.getByRole("textbox", { name: "Ask Buna" })
		await userEvent.fill(field, "Add milk")
		await userEvent.keyboard("{Enter}")
		await expect.element(said("Milk is on the list.")).toBeVisible()
		await expect.element(field).toHaveValue("")
		await world.settle()
		await page.getByRole("button", { name: "Undo" }).last().click()
		const undone = page.getByRole("button", { name: "Undone" })
		await expect.element(undone).toBeDisabled()
		const successes = world.acks.filter((ack) => ack.kind === "success")
		expect(successes, "Undone says it; no toast says it again").toEqual([])
		await shot("undone")
	})

	test("Thoughts opens on a click and shows the reasoning", async () => {
		await mount()
		const reasoning = page.getByText(/Something quick on Tuesday, fish on Wednesday/)
		await expect.element(reasoning).not.toBeVisible()
		await page.getByText("Thoughts", { exact: true }).click()
		await expect.element(reasoning).toBeVisible()
	})

	test("History opens from its button, lists the filed sitting, and opens it", async () => {
		const picked: Array<string | undefined> = []
		await mount({}, <ChatRoomActions frame="desktop" onSession={(id) => picked.push(id)} />)
		await page.getByRole("button", { name: "History" }).click()
		const dialog = page.getByRole("dialog", { name: "History" })
		await expect.element(dialog).toBeVisible()
		await shot("history")
		await dialog.getByRole("button", { name: /What should we have for dinner Thursday/ }).click()
		await expect.element(dialog).not.toBeInTheDocument()
		expect(picked).toHaveLength(1)
		expect(picked[0]).toMatch(/^agentSessions_/)
	})

	test("History that can't be read says so, and Retry brings it", async () => {
		const { world } = await mount({}, <ChatRoomActions frame="desktop" onSession={() => {}} />)
		world.fake.failQuery("agent/sessions:listSessions", new Error("Server Error"))
		world.fake.refresh()
		await page.getByRole("button", { name: "History" }).click()
		const dialog = page.getByRole("dialog", { name: "History" })
		await expect.element(dialog.getByText("Couldn't load your chats")).toBeVisible()
		world.fake.failQuery("agent/sessions:listSessions", undefined)
		await dialog.getByRole("button", { name: "Retry" }).click()
		await expect
			.element(dialog.getByRole("button", { name: /What should we have for dinner Thursday/ }))
			.toBeVisible()
	})

	test("Shift+Enter adds a line, and the field grows to five lines, then scrolls", async () => {
		await mount()
		const field = page.getByRole("textbox", { name: "Ask Buna" })
		await userEvent.click(field)
		await userEvent.keyboard("one{Shift>}{Enter}{/Shift}two")
		await expect.element(field).toHaveValue("one\ntwo")
		const box = field.element() as HTMLTextAreaElement
		const line = Number.parseFloat(getComputedStyle(box).lineHeight)
		await userEvent.fill(field, "1\n2\n3\n4\n5\n6\n7\n8")
		const air = 2 * Number.parseFloat(getComputedStyle(box).paddingTop)
		await expect.poll(() => box.getBoundingClientRect().height).toBeCloseTo(line * 5 + air, 0)
		expect(box.scrollHeight).toBeGreaterThan(box.clientHeight)
	})

	test("the field takes focus on arrival without scrolling what holds it", async () => {
		// The desktop frame once scrolled up 240 px when a focus() reached for a field off-screen.
		const frame = (
			<div data-testid="holder" className="h-[400px] overflow-hidden">
				<div className="h-[1200px]" />
				<ChatSurface frame="panel" />
			</div>
		)
		await mount({}, frame)
		await expect.element(page.getByRole("textbox", { name: "Ask Buna" })).toHaveFocus()
		expect(page.getByTestId("holder").element().scrollTop).toBe(0)
	})

	test("a taller composer stack (a call's pill) keeps a thread read to the end at its end", async () => {
		await mount(
			{},
			<div className="flex h-96 flex-col">
				<ChatSurface frame="panel" />
			</div>,
		)
		const scroller = conversation().element().parentElement as HTMLElement
		const atEnd = () => scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight <= 1
		expect(scroller.scrollHeight).toBeGreaterThan(scroller.clientHeight)
		await expect.poll(atEnd).toBe(true)
		const field = page.getByRole("textbox", { name: "Ask Buna" }).element() as HTMLElement
		const pill = document.createElement("div")
		pill.style.height = "120px"
		field.closest("form")?.before(pill)
		await expect.poll(atEnd).toBe(true)
	})

	test("words a check refuses before sending come back to the field", async () => {
		await mount()
		const field = page.getByRole("textbox", { name: "Ask Buna" })
		const long = "a".repeat(2001)
		await userEvent.fill(field, long)
		await userEvent.keyboard("{Enter}")
		await expect.element(field).toHaveValue(long)
	})

	test("Stop takes the send slot while a reply streams, and leaves it interrupted", async () => {
		await mount({ transport: endlessTransport() })
		await userEvent.fill(page.getByRole("textbox", { name: "Ask Buna" }), "Plan Friday")
		await userEvent.keyboard("{Enter}")
		await expect.element(said("Friday could be lentil curry, or")).toBeVisible()
		await expect.element(page.getByText("Thoughts").last()).toBeVisible()
		await shot("streaming")
		// From the keyboard: the control goes when the reply stops, and focus comes back to the field.
		;(page.getByRole("button", { name: "Stop response" }).element() as HTMLElement).focus()
		await userEvent.keyboard("{Enter}")
		await expect.element(page.getByText("Reply interrupted")).toBeVisible()
		await expect
			.element(page.getByRole("button", { name: "Stop response" }))
			.not.toBeInTheDocument()
		await expect.element(page.getByRole("textbox", { name: "Ask Buna" })).toHaveFocus()
		// Send from the keyboard too: the field keeps focus for the next message.
		await userEvent.fill(page.getByRole("textbox", { name: "Ask Buna" }), "And Saturday?")
		;(page.getByRole("button", { name: "Send" }).element() as HTMLElement).focus()
		await userEvent.keyboard("{Enter}")
		await expect.element(said("And Saturday?")).toBeVisible()
		await expect.element(page.getByRole("textbox", { name: "Ask Buna" })).toHaveFocus()
		// A pointer (a tap on a phone) is left alone: the keyboard never opens by itself.
		;(document.activeElement as HTMLElement | null)?.blur()
		await expect.element(page.getByRole("button", { name: "Stop response" })).toBeVisible()
		await page.getByRole("button", { name: "Stop response" }).click()
		await expect
			.element(page.getByRole("button", { name: "Stop response" }))
			.not.toBeInTheDocument()
		await expect.element(page.getByRole("textbox", { name: "Ask Buna" })).not.toHaveFocus()
	})

	test("a message stopped before it left says Not sent, and Retry sends the same words", async () => {
		let leave = () => {}
		await mount({
			replies: [{ reply: "Lemons are on the list." }],
			holdTransport: new Promise<void>((resolve) => {
				leave = resolve
			}),
		})
		await userEvent.fill(page.getByRole("textbox", { name: "Ask Buna" }), "Add lemons")
		await userEvent.keyboard("{Enter}")
		await expect.element(said("Add lemons")).toBeVisible()
		await page.getByRole("button", { name: "Stop response" }).click()
		// Stopped (its code loads on first use) while the request still waits to leave.
		await expect
			.element(page.getByRole("button", { name: "Stop response" }))
			.not.toBeInTheDocument()
		leave()
		await expect.element(page.getByText("Not sent")).toBeVisible()
		await page.getByRole("button", { name: "Retry" }).click()
		await expect.element(said("Lemons are on the list.")).toBeVisible()
		await expect.element(page.getByText("Not sent")).not.toBeInTheDocument()
		await expect.element(said("Add lemons")).toBeVisible()
	})

	test("a send whose fate is unknown retries under the same turn id", async () => {
		const ids: string[] = []
		const transport: ChatTransport = {
			async send(request, { onEvent }) {
				ids.push(request.clientTurnId)
				onEvent({ type: "start" })
				if (ids.length === 1) throw new Error("socket closed")
				const turn = { runId: `run_${request.clientTurnId}`, clientTurnId: request.clientTurnId }
				onEvent({ type: "turn", ...turn })
				onEvent({ type: "text", id: "t0", delta: "Friday is lentil curry." })
				return { status: "finished" }
			},
		}
		await mount({ transport })
		await userEvent.fill(page.getByRole("textbox", { name: "Ask Buna" }), "Plan Friday")
		await userEvent.keyboard("{Enter}")
		await page.getByRole("button", { name: "Retry" }).click()
		await expect.element(said("Friday is lentil curry.")).toBeVisible()
		expect(ids).toHaveLength(2)
		expect(ids[1]).toBe(ids[0])
		await expect.element(page.getByRole("button", { name: "Retry" })).not.toBeInTheDocument()
	})

	test("a queued turn is done once its saved reply lands, so New chat leaves it behind", async () => {
		let clientTurnId = ""
		const transport: ChatTransport = {
			async send(request, { onEvent }) {
				clientTurnId = request.clientTurnId
				onEvent({ type: "start" })
				onEvent({ type: "queued", runId: "run_q", clientTurnId })
				return { status: "finished" }
			},
		}
		const { world } = await mount({ transport })
		await userEvent.fill(page.getByRole("textbox", { name: "Ask Buna" }), "And Saturday?")
		await userEvent.keyboard("{Enter}")
		await expect.element(page.getByText("Queued")).toBeVisible()
		await recordChatTurn(world.fake.client, {
			message: "And Saturday?",
			clientTurnId,
			runId: "run_q",
			reply: "Saturday is pasta.",
		})
		await expect.element(said("Saturday is pasta.")).toBeVisible()
		// It never streamed here, and a screen reader still hears it.
		await expect.poll(announced).toBe("Buna, Saturday is pasta.")
		await world.runner.run("new_chat", {}, { source: "pointer" })
		await expect.element(page.getByText("Queued")).not.toBeInTheDocument()
		await expect.element(conversation()).not.toBeInTheDocument()
	})

	test("a queued turn whose saved reply lands before the queued word is done too", async () => {
		let record: ((clientTurnId: string) => Promise<unknown>) | undefined
		const transport: ChatTransport = {
			async send(request, { onEvent }) {
				onEvent({ type: "start" })
				await record?.(request.clientTurnId)
				// The saved reply reaches the page first; the stream's queued word comes after.
				await new Promise((resolve) => setTimeout(resolve, 300))
				onEvent({ type: "queued", runId: "run_q2", clientTurnId: request.clientTurnId })
				return { status: "finished" }
			},
		}
		const { world } = await mount({ transport })
		record = (clientTurnId) =>
			recordChatTurn(world.fake.client, {
				message: "And Sunday?",
				clientTurnId,
				runId: "run_q2",
				reply: "Sunday is soup.",
			})
		await userEvent.fill(page.getByRole("textbox", { name: "Ask Buna" }), "And Sunday?")
		await userEvent.keyboard("{Enter}")
		await expect.element(said("Sunday is soup.")).toBeVisible()
		await new Promise((resolve) => setTimeout(resolve, 400))
		await world.runner.run("new_chat", {}, { source: "pointer" })
		await expect.element(page.getByText("Queued")).not.toBeInTheDocument()
		await expect.element(conversation()).not.toBeInTheDocument()
	})

	test("replies that land together are all read out, in order", async () => {
		const acts: ChatActs = {
			send: async () => true,
			stop() {},
			undo() {},
			accept: async () => false,
			retry() {},
			newChat() {},
		}
		const asked: ChatRow = {
			kind: "user",
			key: "u1",
			text: "And the weekend?",
			pending: false,
			queued: false,
			above: "row",
		}
		const reply = (key: string, text: string): ChatRow => ({
			kind: "reply",
			key,
			text,
			reasoning: "",
			streaming: false,
			interrupted: false,
			above: "row",
		})
		const both = [asked, reply("r1", "Saturday is pasta."), reply("r2", "Sunday is soup.")]
		// The question first, then both replies in one update.
		function Batch() {
			const [rows, setRows] = useState<ChatRow[]>([asked])
			useEffect(() => {
				const later = setTimeout(() => setRows(both), 50)
				return () => clearTimeout(later)
			}, [])
			return <Thread rows={rows} acts={acts} />
		}
		await mount({}, <Batch />)
		await expect.poll(announced).toBe("Buna, Saturday is pasta. Buna, Sunday is soup.")
	})

	test("off: a member learns who can turn it on; the owner gets the door", async () => {
		await mount({ status: { enabled: false, entitlement: null } })
		await expect.element(page.getByText("Ask Buna isn't on yet")).toBeVisible()
		await expect
			.element(page.getByText("Whoever runs this Buna can turn it on in Settings."))
			.toBeVisible()
		await expect.element(page.getByRole("textbox", { name: "Ask Buna" })).not.toBeInTheDocument()
		expect(clearance(), "no composer, nothing for the capsule to clear").toBe("")
		await shot("gate-member")
	})

	test("off, for the owner: the key it needs, and Set up Ask Buna opens AI and keys", async () => {
		const { history, router } = routed(<Gate gate="off" owner />)
		await mount({}, <RouterProvider router={router} />)
		await expect.element(page.getByText(/needs an OpenRouter key/)).toBeVisible()
		await expect.element(page.getByRole("button", { name: "Set up Ask Buna" })).toBeVisible()
		await shot("gate-owner")
		await page.getByRole("button", { name: "Set up Ask Buna" }).click()
		await expect.poll(() => history.location.pathname).toBe("/settings/keys")
	})

	test("out of messages, for the owner: Open Settings lands on the plan, on messages", async () => {
		const { history, router } = routed(<Gate gate="quota" owner />)
		await mount({}, <RouterProvider router={router} />)
		await page.getByRole("button", { name: "Open Settings" }).click()
		await expect.poll(() => history.location.pathname).toBe("/settings/plan")
		await expect.poll(() => history.location.search).toBe("?limit=messages")
	})

	const ask = (name: string) => page.getByRole("button", { name, exact: true })

	test("the first time, an empty room says what can be asked, and one tap asks", async () => {
		await mount({ seed: false, replies: [{ reply: "Plan, shop and cook with you." }] })
		await expect.element(page.getByRole("heading", { name: "What's for dinner?" })).toBeVisible()
		await expect.poll(() => page.getByRole("listitem").elements().length).toBe(3)
		await ask("What can you do?").click()
		await expect.element(said("What can you do?")).toBeVisible()
	})

	test("a double tap asks once", async () => {
		const { world } = await mount({ seed: false, replies: [{ reply: "One." }, { reply: "Two." }] })
		const asked = () =>
			world.fake.db.all("agentChatMessages").filter((message) => message.role === "user").length
		await userEvent.dblClick(ask("What can you do?"))
		await expect.element(said("One.")).toBeVisible()
		await world.settle()
		expect(asked()).toBe(1)
	})

	test("Chat opens on tonight's dinner once the last talk is over, and History has that talk", async () => {
		const { world } = await mount({ replies: [{ reply: "Dal, then." }] })
		const { db } = world.fake
		const now = world.runtime.clock.now()
		const open = db.all("agentSessions").find((session) => session.filedAt === undefined)
		if (!open) throw new Error("a sitting is open")
		for (const row of db.all("agentChatMessages"))
			db.patch(row._id, { createdAt: Number(row.createdAt) - 5 * 3_600_000 })
		db.patch(open._id, { expiresAt: now - 1 })
		db.insert("mealSlots", {
			householdId: world.household.householdId,
			date: dayOf(now),
			mealType: "dinner",
			title: "Fish tacos",
			status: "accepted",
		})
		world.fake.refresh()
		await expect.element(page.getByRole("heading", { name: /tonight$/ })).toBeVisible()
		await expect.element(conversation()).not.toBeInTheDocument()
		await shot("empty")
		await ask("Something else tonight").click()
		await expect.element(said("Something else tonight")).toBeVisible()
		await expect.element(said("Basil is on the list for Saturday.")).not.toBeInTheDocument()
	})

	test("out of messages, what was said stays, and the way out takes the field's place", async () => {
		await mount({
			status: { enabled: true, entitlement: { allowed: false, reason: "quota_exceeded" } },
		})
		await expect.element(said("Basil is on the list for Saturday.")).toBeVisible()
		await expect.element(page.getByText("Ask Buna has used this month's messages")).toBeVisible()
		await expect.element(page.getByRole("textbox", { name: "Ask Buna" })).not.toBeInTheDocument()
	})

	test("a tapped receipt opens its room, which shows it as a strip with Undo", async () => {
		const { history, router } = routed(<ChatSurface frame="panel" />)
		await mount(
			{},
			<>
				<RouterProvider router={router} />
				<PlanStrip />
			</>,
		)
		await page.getByRole("button", { name: /^Chickpea tray bake/ }).click()
		expect(history.location.pathname).toBe("/plan")
		const strip = page.getByRole("group", { name: "Change: Tue dinner · Chickpea tray bake" })
		await expect.element(strip).toBeVisible()
		await strip.getByRole("button", { name: "Undo" }).click()
		await expect.element(strip).not.toBeInTheDocument()
		// Back in Chat, the same run reads as undone.
		history.push("/")
		await expect.element(page.getByRole("button", { name: "Undone" })).toBeDisabled()
	})

	describe("Chat is one person's, in one household", () => {
		/** Ana's live turn, her unsent draft and a receipt she opened in Plan. */
		async function anasChat(world: ChatWorld) {
			const field = page.getByRole("textbox", { name: "Ask Buna" })
			await userEvent.fill(field, "Something only Ana asks")
			await userEvent.keyboard("{Enter}")
			await expect.element(said("Friday could be lentil curry, or")).toBeVisible()
			await userEvent.fill(field, "Half a thought of Ana's")
			openReceipt({
				id: "run_ana",
				summary: "Fri dinner · Lentil curry",
				runId: "run_ana",
				room: "plan",
			})
			await expect.element(page.getByRole("group", { name: /^Change: / })).toBeVisible()
			await world.settle()
			return field
		}

		async function expectNothingOfAnas(field: ReturnType<typeof page.getByRole>) {
			await expect.element(said("Something only Ana asks")).not.toBeInTheDocument()
			await expect.element(said("Friday could be lentil curry, or")).not.toBeInTheDocument()
			await expect.element(field).toHaveValue("")
			await expect.element(page.getByRole("group", { name: /^Change: / })).not.toBeInTheDocument()
			expect(storedWith("Half a thought"), "the draft is not left on the device").toEqual([])
		}

		/** Storage keys whose value holds `text`. */
		const storedWith = (text: string) =>
			Object.keys(localStorage).filter((key) => localStorage.getItem(key)?.includes(text))

		/** A second household Ana belongs to; the first stays her default. */
		function allotment(world: ChatWorld) {
			const other = world.fake.db.insert("households", {
				name: "The Allotment",
				defaultServings: 2,
			})
			world.fake.db.insert("householdMembers", {
				householdId: other,
				userId: world.household.userIds.ana,
				role: "owner",
			})
			return () =>
				world.fake.client.mutation(api.householdMembers.setDefaultHousehold, {
					householdId: other,
				})
		}

		const surfaces = (
			<>
				<ChatScope />
				<ChatSurface frame="panel" />
				<PlanStrip />
			</>
		)

		test("Ana signs out and Chris signs in: her turn, draft and receipt are gone, and her reply stops", async () => {
			let aborted = false
			const transport = endlessTransport(() => {
				aborted = true
			})
			const { world } = await mount({ transport }, surfaces)
			const field = await anasChat(world)
			await world.runtime.auth.signOut()
			const chris = HOUSEHOLD.members[1]
			await world.runtime.auth.signInEmail({ email: chris.email, password: "test-only" })
			await expectNothingOfAnas(field)
			expect(aborted, "Ana's stream is let go").toBe(true)
		})

		test("Ana switches household: the turn, draft and receipt from the first one are gone", async () => {
			const { world } = await mount({ transport: endlessTransport() }, surfaces)
			const switchHousehold = allotment(world)
			const field = await anasChat(world)
			await switchHousehold()
			await world.settle()
			await expectNothingOfAnas(field)
		})

		test("a send still waiting when Ana switches household shows nothing in the new one, nor comes back as its draft", async () => {
			let aborted = false
			// Waiting before it leaves (the real transport waits for the session token first).
			const waiting: ChatTransport = {
				send: (_request, { signal }) =>
					new Promise((resolve) =>
						signal?.addEventListener("abort", () => {
							aborted = true
							resolve({ status: "aborted", sent: false })
						}),
					),
			}
			const { world } = await mount({ transport: waiting }, surfaces)
			const switchHousehold = allotment(world)
			const field = page.getByRole("textbox", { name: "Ask Buna" })
			await userEvent.fill(field, "Something only Ana asks")
			await userEvent.keyboard("{Enter}")
			await expect.element(field).toHaveValue("")
			await expect.element(said("Something only Ana asks")).toBeVisible()
			await switchHousehold()
			await world.settle()
			await expect.poll(() => aborted, { timeout: 10_000 }).toBe(true)
			// The dropped send answers "not sent"; its words must not come back here, nor say so here.
			await new Promise((resolve) => setTimeout(resolve, 100))
			await expect.element(field).toHaveValue("")
			await expect.element(said("Something only Ana asks")).not.toBeInTheDocument()
			await expect.element(page.getByText("Not sent")).not.toBeInTheDocument()
			expect(storedWith("Something only Ana asks")).toEqual([])
		})

		test("Ana's last household goes while the shell stays (she is on Settings): her turn, stream, Undo, draft and receipt go too", async () => {
			let aborted = false
			const transport = endlessTransport(() => {
				aborted = true
			})
			const { world } = await mount({ transport }, surfaces)
			const { householdId, userIds } = world.household
			// The backend knows who asks, membership or not.
			world.fake.db.insert("fakeSession", { userId: userIds.ana })
			await anasChat(world)
			boundChatStore()?.undoStarted("run_ana")
			const membership = world.fake.db
				.all("householdMembers")
				.find((m) => m.userId === userIds.ana && m.householdId === householdId)
			if (!membership) throw new Error("Ana is a member")
			// Removed elsewhere; any write makes the fake answer again (this one is refused).
			world.fake.db.delete(membership._id)
			await world.fake.client
				.mutation(api.householdMembers.setDefaultHousehold, { householdId })
				.catch(() => {})
			await world.settle()
			await expect.poll(() => aborted, { timeout: 10_000 }).toBe(true)
			expect(boundChatStore()?.read()).toMatchObject({ turns: [], undoing: new Set() })
			expect(sharedChatDraft().get()).toBe("")
			await expect.element(page.getByRole("group", { name: /^Change: / })).not.toBeInTheDocument()
			expect(storedWith("Half a thought")).toEqual([])
		})

		test("an Ask link's words (open_ask with a draft) are typed into Ana's field, unsent, and kept for her here", async () => {
			const { world } = await mount({}, surfaces)
			const words = "Plan the next few days"
			const opened = await world.runner.run("open_ask", { draft: words }, { source: "pointer" })
			expect(opened).toMatchObject({ ok: true })
			await expect.element(page.getByRole("textbox", { name: "Ask Buna" })).toHaveValue(words)
			await expect.element(said(words)).not.toBeInTheDocument()
			expect(storedWith(words)).toEqual([expect.stringMatching(/^buna\.chat\.draft:[^:]+:[^:]+$/)])
		})

		test("New chat asked from the palette in Ana's kitchen, its code still loading at a switch, cuts nothing", async () => {
			let release = () => {}
			const until = new Promise<void>((resolve) => {
				release = resolve
			})
			const { world } = await mount({ holdLoads: { actions: ["new_chat"], until } }, surfaces)
			const switchHousehold = allotment(world)
			await expect.element(said("Basil is on the list for Saturday.")).toBeVisible()
			const asked = world.runner.run("new_chat", {}, { source: "palette" })
			await switchHousehold()
			await world.settle()
			release()
			expect(await asked).toMatchObject({ ok: false, code: "cancelled" })
			expect(boundChatStore()?.read().cutAt).toBeUndefined()
			expect(Object.keys(localStorage).filter((key) => key.startsWith("buna.chat.cutAt"))).toEqual(
				[],
			)
		})

		test("a send whose code is still loading when Ana switches household is never sent", async () => {
			let release = () => {}
			const askLoads = new Promise<void>((resolve) => {
				release = resolve
			})
			const sent: string[] = []
			const transport: ChatTransport = {
				send: (request) => {
					sent.push(request.message)
					return new Promise(() => {})
				},
			}
			const { world } = await mount(
				{ transport, holdLoads: { actions: ["ask_buna"], until: askLoads } },
				surfaces,
			)
			const switchHousehold = allotment(world)
			const field = page.getByRole("textbox", { name: "Ask Buna" })
			await userEvent.fill(field, "Something only Ana asks")
			await userEvent.keyboard("{Enter}")
			await expect.element(field).toHaveValue("")
			await switchHousehold()
			await world.settle()
			release()
			await new Promise((resolve) => setTimeout(resolve, 200))
			expect(sent, "nothing reaches the model for the new household").toEqual([])
			await expect.element(said("Something only Ana asks")).not.toBeInTheDocument()
			await expect.element(field).toHaveValue("")
		})
	})

	test("a wide room is read as a column, and scrolls at the page's own edge", async () => {
		await page.viewport(1280, 800)
		await mount(
			{},
			<div className="flex h-96 w-[1200px] flex-col">
				<ChatSurface frame="room" column="mx-auto w-full max-w-3xl" />
			</div>,
		)
		await expect.element(conversation()).toBeVisible()
		const talk = conversation().element()
		expect(talk.clientWidth).toBe(768)
		expect(talk.parentElement?.clientWidth).toBe(1200)
	})

	test("New chat by key goes on in the field, and goes itself", async () => {
		await mount(
			{},
			<div className="flex h-96 flex-col">
				<ChatRoomActions frame="desktop" onSession={() => {}} />
				<ChatSurface frame="room" />
			</div>,
		)
		await expect.element(conversation()).toBeVisible()
		const leave = page.getByRole("button", { name: "New chat" })
		;(leave.element() as HTMLElement).focus()
		await userEvent.keyboard("{Enter}")
		await expect.element(leave).not.toBeInTheDocument()
		await expect.element(page.getByRole("textbox", { name: "Ask Buna" })).toHaveFocus()
	})

	test("Use puts a suggestion on the plan and the card says so, not a toast", async () => {
		const { world } = await mount()
		suggestToday(world.fake.db)
		world.fake.refresh()
		await page.getByRole("button", { name: "Use: add Lentil curry to the plan, Thursday" }).click()
		await expect.element(page.getByText("On the plan", { exact: true })).toBeVisible()
		await expect
			.element(page.getByRole("button", { name: "Use: add Lentil curry to the plan, Thursday" }))
			.not.toBeInTheDocument()
		expect(world.acks.filter((ack) => ack.kind === "success")).toEqual([])
	})

	test("an accepted import says Imported, not On the plan", async () => {
		const imported = {
			id: "r1",
			kind: "recipe_import",
			state: "accepted" as const,
			title: "Tomato rice",
		}
		await mount({}, <ResultCard result={imported} />)
		await expect.element(page.getByText("Imported", { exact: true })).toBeVisible()
		await expect.element(page.getByText("On the plan")).not.toBeInTheDocument()
	})

	test("links: a heybuna.com recipe stays in the app; a script link is only text", async () => {
		const reply =
			"Try [lentil curry](https://heybuna.com/recipes/lentil-curry), not [this](javascript:alert(1)) or <b>bold</b>."
		await mount({ seed: false, replies: [{ reply }] })
		await userEvent.fill(page.getByRole("textbox", { name: "Ask Buna" }), "Dinner?")
		await userEvent.keyboard("{Enter}")
		const inApp = page.getByRole("link", { name: "lentil curry" })
		await expect.element(inApp).toHaveAttribute("href", "/recipes/lentil-curry")
		expect(inApp.element().getAttribute("target")).toBeNull()
		await expect.element(page.getByRole("link", { name: "this" })).not.toBeInTheDocument()
		await expect.element(conversation().getByText(/<b>bold<\/b>/)).toBeVisible()
	})
})
