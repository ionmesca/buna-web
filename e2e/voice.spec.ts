import { expect, type Locator, type Page, test } from "@playwright/test"

// S9 journey on the seeded lane: sign-in, the shell and the household are the real local backend;
// the call runs on the FAKE voice pair (window.__bunaVoice: a scripted GPT-Live transport and fake
// `agent/live:*`), which every VITE_E2E=1 build installs, because the local backend holds only a
// dummy OpenAI key (its free refusals are checked in tests/contract/voice.contract.ts). No
// microphone, no OpenAI, no paid start. The person never leaves the page: consent, listening, a
// delegated request, working, Buna speaking in the capsule, end. On the phone project a hidden
// page ends the call with the note. Fake-tested only: the owner's first real call is the proof.

interface ScriptedCall {
	input(text: string, startMs: number, endMs: number): void
	output(text: string, startMs: number, endMs: number): void
	delegation(id: string, offsetMs?: number): void
	outputLevel: number | null
	sentOf(type: string): Array<Record<string, unknown>>
}
interface FakeVoicePage {
	current(): ScriptedCall | undefined
	starts: Array<{ consent: boolean }>
	submits: Array<{ delegationId: string }>
	usage: Array<{ final: boolean; endReason?: string }>
	pushTurn(id: string, turn: unknown): void
	script: { autoStart: boolean }
}
type VoiceWindow = Window & {
	__bunaVoice?: FakeVoicePage
	__buna?: {
		actions: { run(name: string, input: unknown): Promise<{ ok: boolean; code?: string }> }
	}
}

async function visit(page: Page, path: string) {
	await page.goto(path)
	await expect(page.locator("[data-shell=desktop], [data-shell=mobile]")).toBeVisible()
}

/** Holds the primary button on the "+" for `ms`, then lets go. */
async function holdPlus(page: Page, ms: number) {
	const plus = page.getByRole("button", { name: "Add or ask" }).first()
	const box = await plus.boundingBox()
	if (!box) throw new Error("No + to hold")
	await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
	await page.mouse.down()
	await page.waitForTimeout(ms)
	await page.mouse.up()
}

/**
 * Holds the "+" until voice hears it. Until the page knows whose it is (the person and their
 * household's first answer), a hold answers "still loading" and is held again.
 */
async function holdToTalk(page: Page, heard: Locator) {
	await expect(async () => {
		await holdPlus(page, 600)
		await expect(heard).toBeVisible({ timeout: 1500 })
	}).toPass({ timeout: 10_000 })
}

const face = (page: Page) => page.locator("[data-voice-face]").first()

test.describe("voice, fake-tested", () => {
	test("consent, start in place, a delegated request, working, speaking, end", async ({ page }) => {
		await visit(page, "/plan")
		const sheet = page.getByRole("dialog", { name: "Talking to Buna" })
		await holdToTalk(page, sheet)
		await expect(page).toHaveURL(/\/plan$/)
		await sheet.getByRole("button", { name: "Start talking" }).click()
		await expect(sheet).toBeHidden()
		await expect
			.poll(() =>
				page.evaluate(() => (window as VoiceWindow).__bunaVoice?.starts.map((s) => s.consent)),
			)
			.toEqual([true])
		await expect(
			page.getByRole("button", { name: "Voice is live, open Chat" }).first(),
		).toBeVisible()
		await expect(face(page)).toHaveAttribute("data-voice-face", "listening")

		await page.evaluate(() => {
			const call = (window as VoiceWindow).__bunaVoice?.current()
			call?.input("Add cherry tomatoes to the list", 0, 1400)
			call?.delegation("d1", 1400)
		})
		await expect
			.poll(() =>
				page.evaluate(() =>
					(window as VoiceWindow).__bunaVoice?.submits.map((s) => s.delegationId),
				),
			)
			.toEqual(["d1"])
		await page.evaluate(() =>
			(window as VoiceWindow).__bunaVoice?.pushTurn("d1", {
				runId: "run_d1",
				state: "running",
				changes: [],
			}),
		)
		await expect(face(page)).toHaveAttribute("data-voice-face", "working")

		await page.evaluate(() =>
			(window as VoiceWindow).__bunaVoice?.pushTurn("d1", {
				runId: "run_d1",
				state: "settled",
				outcome: "done",
				changes: [{ key: "k1", summary: "Added cherry tomatoes" }],
				speech: "Cherry tomatoes are on your list.",
			}),
		)
		await expect
			.poll(() =>
				page.evaluate(() =>
					JSON.stringify(
						(window as VoiceWindow).__bunaVoice?.current()?.sentOf("session.thinking.append") ?? [],
					),
				),
			)
			.toContain("Added cherry tomatoes")
		await page.evaluate(() => {
			const call = (window as VoiceWindow).__bunaVoice?.current()
			if (!call) return
			call.outputLevel = 0.3
			call.output("Cherry tomatoes are on your list.", 1500, 2900)
		})
		await expect(face(page)).toHaveAttribute("data-voice-face", "speaking")
		const capsule = page.getByRole("button", { name: /Open chat/ })
		await expect(capsule).toBeVisible()
		await expect(capsule).toContainText("Cherry tomatoes")

		await page.evaluate(() => {
			const call = (window as VoiceWindow).__bunaVoice?.current()
			if (call) call.outputLevel = 0
		})
		await expect(capsule).toBeHidden({ timeout: 6000 })

		const ended = await page.evaluate(() =>
			(window as VoiceWindow).__buna?.actions.run("end_voice", {}),
		)
		expect(ended?.ok).toBe(true)
		await expect
			.poll(
				() => page.evaluate(() => (window as VoiceWindow).__bunaVoice?.usage.some((u) => u.final)),
				{
					timeout: 6000,
				},
			)
			.toBe(true)
		await expect(page.getByRole("button", { name: "Add or ask" }).first()).toBeVisible()
	})

	test("on a phone, a page hidden for 2 s ends the call with the note", async ({ page }, info) => {
		test.skip(info.project.name !== "iphone-webkit", "the touch-device rule")
		await page.addInitScript(() =>
			localStorage.setItem("buna.voice.consent.acceptedAt", "1759536000000"),
		)
		await visit(page, "/plan")
		// The voice room binds just after the page boots; until then a start answers "still loading".
		await expect
			.poll(() =>
				page.evaluate(() =>
					(window as VoiceWindow).__buna?.actions
						.run("talk_to_buna", {})
						.then((answer) => answer.ok),
				),
			)
			.toBe(true)
		await expect(face(page)).toHaveAttribute("data-voice-face", "listening")
		await page.evaluate(() => {
			Object.defineProperty(document, "visibilityState", {
				configurable: true,
				get: () => "hidden",
			})
			document.dispatchEvent(new Event("visibilitychange"))
		})
		await page.waitForTimeout(2300)
		await page.evaluate(() => {
			Object.defineProperty(document, "visibilityState", {
				configurable: true,
				get: () => "visible",
			})
			document.dispatchEvent(new Event("visibilitychange"))
		})
		const note = "Call ended when Buna went to the background"
		await expect(page.locator("[data-voice-capsule=notice]")).toContainText(note)
		await expect(page.getByRole("status").filter({ hasText: note })).toHaveCount(1)
		await expect
			.poll(
				() =>
					page.evaluate(
						() => (window as VoiceWindow).__bunaVoice?.usage.find((u) => u.final)?.endReason,
					),
				{ timeout: 6000 },
			)
			.toBe("background")
	})

	test("?voice=off turns voice off on this device: a long press starts nothing", async ({
		page,
	}) => {
		await visit(page, "/plan?voice=off")
		await holdPlus(page, 600)
		await expect(page.getByRole("dialog", { name: "Talking to Buna" })).toBeHidden()
		const answer = await page.evaluate(() =>
			(window as VoiceWindow).__buna?.actions.run("talk_to_buna", {}),
		)
		expect(answer).toMatchObject({ ok: false, code: "unavailable" })
		await visit(page, "/plan?voice=on")
		// Until voice knows whose page this is, a press answers "still loading"; then it starts.
		await expect
			.poll(() =>
				page.evaluate(() =>
					(window as VoiceWindow).__buna?.actions
						.run("talk_to_buna", {})
						.then((answer) => answer.ok),
				),
			)
			.toBe(true)
	})
})
