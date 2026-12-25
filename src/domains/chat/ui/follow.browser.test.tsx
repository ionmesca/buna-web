// The thread's scroll and the composer's focus line, in real Chromium: a reply that streams keeps the
// end in view, never pulls back a reader who scrolled up, and there is one way down again.
import "@/design-system/styles/app.css"
import { expect, test } from "vitest"
import { page, userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import { chatWorld } from "../../../../fixtures/household/chat-world"
import type { ChatRow } from "../rows"
import { Composer } from "./Composer"
import { Thread } from "./Thread"
import type { ChatActs } from "./use-chat"

const acts = { undone: new Set(), undoing: new Set() } as unknown as ChatActs

const asked = (n: number, pending = false): ChatRow => ({
	above: "turn",
	kind: "user",
	key: `turn:${n}:user`,
	text: `Question ${n}`,
	pending,
	queued: false,
})
const answered = (n: number, words: number, streaming = false): ChatRow => ({
	above: "turn",
	kind: "reply",
	key: `turn:${n}:reply`,
	text: "One more thing about dinner. ".repeat(words),
	reasoning: "",
	streaming,
	interrupted: false,
})
const history = Array.from({ length: 12 }, (_, n) => [asked(n), answered(n, 6)]).flat()

test("a mouse opens + while the field has focus, though the capsule moves when focus goes", async () => {
	const world = chatWorld()
	const composer = <Composer streaming={false} onSend={async () => true} onStop={() => {}} inBar />
	await render(world.wrap(<div className="[--chat-row-start:82px]">{composer}</div>))
	await userEvent.click(page.getByRole("textbox", { name: "Ask Buna" }))
	const plus = page.getByRole("button", { name: "Attach" })
	const left = () => plus.element().getBoundingClientRect().left
	await expect.poll(left).toBeLessThan(20)
	await userEvent.click(plus, { delay: 150, position: { x: 8, y: 20 } })
	await expect.element(page.getByText("Ask about a photo")).toBeVisible()
})

async function open() {
	const world = chatWorld()
	const at = (rows: ChatRow[]) =>
		world.wrap(
			<div className="flex h-[600px] w-[390px] flex-col bg-background">
				<Thread rows={rows} acts={acts} arriving={false} />
			</div>,
		)
	const screen = await render(at(history))
	const scroller = page.getByRole("list", { name: "Conversation" }).element()
		.parentElement as HTMLElement
	return {
		scroller,
		show: (rows: ChatRow[]) => screen.rerender(at([...history, ...rows])),
		fromEnd: () => scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight,
	}
}
const newest = () => page.getByRole("button", { name: "Newest message" })
const offered = () => newest().element().closest("[inert]") === null

test("a reply that grows keeps its end in view", async () => {
	const { show, fromEnd } = await open()
	expect(fromEnd()).toBeLessThanOrEqual(1)
	await show([asked(20, true), answered(20, 10, true)])
	await expect.poll(fromEnd).toBeLessThanOrEqual(1)
	await show([asked(20, true), answered(20, 40, true)])
	await expect.poll(fromEnd).toBeLessThanOrEqual(1)
	await expect.poll(offered).toBe(false)
})

test("a reader who scrolled up stays put while the reply grows, and one press goes back down", async () => {
	const { scroller, show, fromEnd } = await open()
	await show([asked(20), answered(20, 5, true)])
	await expect.poll(fromEnd).toBeLessThanOrEqual(1)
	scroller.scrollTop -= 400
	await expect.poll(offered).toBe(true)
	const kept = scroller.scrollTop
	await show([asked(20), answered(20, 40, true)])
	await new Promise((done) => setTimeout(done, 300))
	expect(scroller.scrollTop).toBe(kept)
	await userEvent.click(newest())
	await expect.poll(fromEnd).toBeLessThanOrEqual(1)
	await expect.poll(offered).toBe(false)
})

test("a reply that grows before the browser reports the reader's scroll does not win the race", async () => {
	const { scroller, show } = await open()
	scroller.scrollTop -= 400
	const kept = scroller.scrollTop
	await show([asked(20), answered(20, 10, true)])
	await expect.poll(offered).toBe(true)
	expect(scroller.scrollTop).toBe(kept)
})

test("sending from further up goes to what was sent", async () => {
	const { scroller, show, fromEnd } = await open()
	scroller.scrollTop = 0
	await expect.poll(offered).toBe(true)
	await show([asked(21, true)])
	await expect.poll(fromEnd).toBeLessThanOrEqual(1)
})

test("a reader who scrolled up stays put when a question is saved after an older one failed", async () => {
	const { scroller, show, fromEnd } = await open()
	const failed = asked(20, true)
	await show([failed])
	await show([failed, asked(21, true), answered(21, 40, true)])
	await expect.poll(fromEnd).toBeLessThanOrEqual(1)
	scroller.scrollTop -= 400
	await expect.poll(offered).toBe(true)
	const kept = scroller.scrollTop
	await show([failed, asked(21), answered(21, 40)])
	await new Promise((done) => setTimeout(done, 300))
	expect(scroller.scrollTop).toBe(kept)
	// The next question still goes to itself.
	await show([failed, asked(21), answered(21, 40), asked(22, true)])
	await expect.poll(fromEnd).toBeLessThanOrEqual(1)
})

test("the way down hands the keyboard's focus to the newest message, not to nowhere", async () => {
	const { scroller, fromEnd } = await open()
	scroller.scrollTop = 0
	await expect.poll(offered).toBe(true)
	;(newest().element() as HTMLElement).focus()
	await userEvent.keyboard("{Enter}")
	await expect.poll(fromEnd).toBeLessThanOrEqual(1)
	const rows = page.getByRole("list", { name: "Conversation" }).element()
	expect(document.activeElement).toBe(rows.lastElementChild)
})

test("the composer draws its focus line for the Tab key alone", async () => {
	const world = chatWorld()
	await render(
		world.wrap(
			<>
				<button type="button">Before</button>
				<Composer streaming={false} onSend={async () => true} onStop={() => {}} autoFocus />
			</>,
		),
	)
	const field = page.getByRole("textbox", { name: "Ask Buna" })
	const line = () => getComputedStyle(field.element().closest("form") as Element).boxShadow
	await expect.element(field).toHaveFocus()
	const rest = line()
	await userEvent.click(page.getByRole("button", { name: "Before" }))
	await userEvent.click(field)
	expect(line()).toBe(rest)
	await userEvent.tab({ shift: true })
	await userEvent.tab()
	await expect.element(field).toHaveFocus()
	await expect.poll(line).not.toBe(rest)
	await userEvent.click(page.getByRole("button", { name: "Before" }))
	await expect.poll(line).toBe(rest)
})
