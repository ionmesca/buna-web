// A reply being written, in real Chromium: its words appear one after another, the end stays in view,
// and the checked reply takes over without touching the words that stay the same.
import "@/design-system/styles/app.css"
import { expect, test } from "vitest"
import { page } from "vitest/browser"
import { render } from "vitest-browser-react"
import { chatWorld } from "../../../../fixtures/household/chat-world"
import type { ChatRow } from "../rows"
import { Thread } from "./Thread"
import type { ChatActs } from "./use-chat"

const acts = { undone: new Set(), undoing: new Set() } as unknown as ChatActs

const asked: ChatRow = {
	above: "row",
	kind: "user",
	key: "turn:1",
	text: "What's for dinner on Thursday?",
	pending: true,
	queued: false,
}
const reply = (text: string, streaming = true): ChatRow => ({
	above: "turn",
	kind: "reply",
	key: "run:1:reply",
	text,
	reasoning: "",
	streaming,
	interrupted: false,
})

async function open(rows: ChatRow[]) {
	const world = chatWorld()
	const at = (next: ChatRow[]) =>
		world.wrap(
			<div className="flex h-[260px] w-[390px] flex-col bg-background">
				<Thread rows={next} acts={acts} />
			</div>,
		)
	const screen = await render(at(rows))
	const thread = page.getByRole("list", { name: "Conversation" }).element()
	return {
		thread,
		scroller: thread.parentElement as HTMLElement,
		show: (next: ChatRow[]) => screen.rerender(at(next)),
		words: () => (thread.lastElementChild?.textContent ?? "").replace(/^Buna, |▍/g, ""),
		word: (text: string) =>
			[...thread.querySelectorAll(".chat-word")].find((el) => el.textContent === text),
	}
}

test("words appear one after another, whole, and the end stays in view", async () => {
	const { show, words, scroller, thread } = await open([asked])
	const text = `How about [lentil curry](https://heybuna.com/recipes/lentil-curry)? ${"It is quick and uses what you have. ".repeat(12)}`
	const seen: string[] = []
	const watch = new MutationObserver(() => seen.push(words()))
	watch.observe(thread, { childList: true, subtree: true, characterData: true })
	await show([asked, reply(text)])
	await expect.poll(words, { timeout: 5000 }).toMatch(/uses what you have\.\s*$/)
	watch.disconnect()
	// How many steps there are depends on how many frames a busy machine paints; that each one only
	// adds to the one before doesn't.
	const steps = [...new Set(seen)]
	expect(steps.length).toBeGreaterThan(3)
	for (const [at, step] of steps.entries()) {
		expect(step).not.toMatch(/\[|https/)
		expect(step.startsWith((steps[at - 1] ?? "").trimEnd())).toBe(true)
	}
	await expect
		.poll(() => scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight)
		.toBeLessThanOrEqual(1)
})

test("the checked reply changes only the words that differ, then stands as plain text", async () => {
	const { show, words, word, thread } = await open([asked])
	await show([asked, reply("Thursday is open for something quick")])
	await expect.poll(words).toBe("Thursday is open for something quick")
	const kept = word("Thursday")
	const gone = word("quick")
	await show([asked, reply("Thursday is open for something slow and warm.", false)])
	await expect.poll(words).toBe("Thursday is open for something slow and warm.")
	expect(word("Thursday")).toBe(kept)
	expect(gone?.isConnected).toBe(false)
	await expect.poll(() => thread.querySelectorAll(".chat-word").length).toBe(0)
	expect(words()).toBe("Thursday is open for something slow and warm.")
})

test("a stopped draft is not read out; the saved reply is, once, and no mark flashes as it arrives", async () => {
	const { show, words, thread } = await open([asked])
	const said = () => document.querySelector("p[aria-live]")?.textContent
	await show([asked, reply("Thursday is open")])
	await expect.poll(words).toBe("Thursday is open")
	await show([asked, { ...reply("Thursday is open", false), draft: true } as ChatRow])
	await expect.poll(() => thread.querySelectorAll(".chat-word").length).toBe(0)
	expect(said()).toBe("")
	const seen: string[] = []
	const watch = new MutationObserver(() => seen.push(words()))
	watch.observe(thread, { childList: true, subtree: true, characterData: true })
	await show([asked, reply("Thursday is open for **something quick and warm** tonight.", false)])
	await expect.poll(words).toBe("Thursday is open for something quick and warm tonight.")
	watch.disconnect()
	expect(seen.join("")).not.toContain("*")
	expect(said()).toBe("Buna, Thursday is open for something quick and warm tonight.")
})

test("a reply that is already there when the thread opens is simply there", async () => {
	const { words, thread } = await open([asked, reply("Thursday is open.", false)])
	expect(words()).toBe("Thursday is open.")
	expect(thread.querySelectorAll(".chat-word")).toHaveLength(0)
})
