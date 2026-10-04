// Voice's review shots (S9). Every state runs on the fake voice pair (window.__bunaVoice), which an
// e2e build always uses: no microphone, no OpenAI. Each setup scripts what GPT-Live would say.
import type { Page } from "@playwright/test"
import type { Shot } from "../shots.spec.ts"

interface ScriptedCall {
	input(text: string, startMs: number, endMs: number): void
	output(text: string, startMs: number, endMs: number): void
	delegation(id: string, offsetMs?: number): void
	outputLevel: number | null
	inputLevel: number | null
}
interface FakeVoicePage {
	current(): ScriptedCall | undefined
	script: { autoStart: boolean; micProblem?: string }
	startAnswers: unknown[]
	submits: unknown[]
	pushTurn(id: string, turn: unknown): void
}
type VoiceWindow = Window & {
	__bunaVoice?: FakeVoicePage
	__buna?: { actions: { run(name: string, input: unknown): Promise<{ ok: boolean }> } }
}

const PATH = "/plan"

/** Waits for the voice room, gives consent on this device, and lets `prepare` script the fake. */
async function ready(page: Page, consented = true) {
	await page.waitForFunction(() => Boolean((window as VoiceWindow).__bunaVoice))
	await page.evaluate((given) => {
		if (given) localStorage.setItem("buna.voice.consent.acceptedAt", "1759536000000")
		else localStorage.removeItem("buna.voice.consent.acceptedAt")
	}, consented)
}

async function talk(page: Page) {
	await page.evaluate(() => (window as VoiceWindow).__buna?.actions.run("talk_to_buna", {}))
}

async function live(page: Page) {
	await ready(page)
	await talk(page)
	await page.waitForSelector("[data-voice-face]")
}

async function working(page: Page) {
	await live(page)
	await page.evaluate(() => {
		const call = (window as VoiceWindow).__bunaVoice?.current()
		call?.input("Add cherry tomatoes for Friday's salad", 0, 1600)
		call?.delegation("d1", 1600)
	})
	await page.waitForFunction(() => ((window as VoiceWindow).__bunaVoice?.submits.length ?? 0) > 0)
	await page.evaluate(() =>
		(window as VoiceWindow).__bunaVoice?.pushTurn("d1", {
			runId: "run_d1",
			state: "running",
			changes: [],
		}),
	)
	await page.waitForSelector("[data-voice-face=working]")
}

const REPLY =
	"Cherry tomatoes are on your list. They'll sit with the produce for Friday's salad, next to the lemons."

async function speaking(page: Page) {
	await working(page)
	await page.evaluate((reply) => {
		const call = (window as VoiceWindow).__bunaVoice?.current()
		if (!call) return
		call.outputLevel = 0.4
		call.output(reply, 1800, 2400)
	}, REPLY)
	await page.waitForSelector("[data-voice-capsule=reply]")
	await page.waitForTimeout(900)
}

export const shots: Shot[] = [
	{
		name: "voice-consent",
		path: PATH,
		setup: async (page) => {
			await ready(page, false)
			await talk(page)
			await page.getByRole("dialog", { name: "Talking to Buna" }).waitFor()
			await page.waitForTimeout(400)
		},
	},
	{
		name: "voice-connecting",
		path: PATH,
		setup: async (page) => {
			await ready(page)
			await page.evaluate(() => {
				const voice = (window as VoiceWindow).__bunaVoice
				if (voice) voice.script.autoStart = false
			})
			await talk(page)
			await page.waitForSelector("[data-voice-face=connecting]")
		},
	},
	{
		name: "voice-listening",
		path: PATH,
		setup: async (page) => {
			await live(page)
			await page.evaluate(() => {
				const call = (window as VoiceWindow).__bunaVoice?.current()
				if (call) call.inputLevel = 0.5
				call?.input("Add cherry tomatoes", 0, 900)
			})
			await page.waitForTimeout(300)
		},
	},
	{ name: "voice-working", path: PATH, setup: working },
	{ name: "voice-speaking", path: PATH, setup: speaking },
	{
		name: "voice-reply-capsule",
		path: PATH,
		setup: async (page) => {
			await speaking(page)
			await page.evaluate(() => {
				const call = (window as VoiceWindow).__bunaVoice?.current()
				if (call) call.outputLevel = 0
			})
			await page.waitForTimeout(1000)
		},
	},
	{
		name: "voice-error",
		path: PATH,
		setup: async (page) => {
			await ready(page)
			await page.evaluate(() => {
				const voice = (window as VoiceWindow).__bunaVoice
				if (voice) voice.script.micProblem = "micBlocked"
			})
			await talk(page)
			await page.waitForSelector("[data-voice-capsule=problem]")
			await page.waitForTimeout(400)
		},
	},
	{
		name: "voice-unavailable",
		path: PATH,
		setup: async (page) => {
			await ready(page)
			await page.evaluate(() =>
				(window as VoiceWindow).__bunaVoice?.startAnswers.push({
					ok: false,
					error: "s2s_disabled",
				}),
			)
			await talk(page)
			await page.waitForSelector("[data-voice-capsule=problem]")
			await page.waitForTimeout(400)
		},
	},
]
