// The Chat pill's readings and controls (native AskPillState, ask-pill.md): mute only while live,
// stop while Buna talks, the ✕ always; a lost or failed line retries when trying helps; the quiet
// warning in warning ink. With VITE_VOICE_SHOTS=1, it also saves each reading as a PNG at
// 390 and 1440 wide, light and dark, for review (S9 shots: the pill lives in Chat, placed by S8).
import "@/design-system/styles/app.css"
import { describe, expect, test, vi } from "vitest"
import { cdp, page } from "vitest/browser"
import { render } from "vitest-browser-react"
import type { VoicePhase } from "../machine"
import { VoiceFaceView } from "./VoiceFace"
import { VoicePillView } from "./VoicePill"

const READINGS: Array<{ name: string; phase: VoicePhase; live: boolean; muted?: boolean }> = [
	{ name: "connecting", phase: { kind: "connecting" }, live: false },
	{ name: "listening", phase: { kind: "listening", words: "" }, live: true },
	{
		name: "listening-words",
		phase: { kind: "listening", words: "add some cherry tomatoes for Friday's salad" },
		live: true,
	},
	{ name: "muted", phase: { kind: "listening", words: "" }, live: true, muted: true },
	{ name: "working", phase: { kind: "working" }, live: true },
	{
		name: "speaking",
		phase: { kind: "speaking", text: "Cherry tomatoes are on your list." },
		live: true,
	},
	{ name: "silenced", phase: { kind: "silenced" }, live: true },
	{ name: "ending-soon", phase: { kind: "endingSoon" }, live: true },
	{ name: "lost", phase: { kind: "lost" }, live: false },
	{ name: "error", phase: { kind: "failed", reason: "micBlocked" }, live: false },
	{ name: "unavailable", phase: { kind: "failed", reason: "notEntitled" }, live: false },
]

function Pill({ reading, handlers }: { reading: (typeof READINGS)[number]; handlers: Handlers }) {
	return (
		<VoicePillView
			phase={reading.phase}
			live={reading.live}
			muted={reading.muted ?? false}
			level={() => 0.4}
			{...handlers}
		/>
	)
}

type Handlers = Record<"onSilence" | "onRetry" | "onPlan" | "onToggleMute" | "onEnd", () => void>
const handlers = (): Handlers => ({
	onSilence: vi.fn(),
	onRetry: vi.fn(),
	onPlan: vi.fn(),
	onToggleMute: vi.fn(),
	onEnd: vi.fn(),
})
const find = (name: string) => {
	const reading = READINGS.find((r) => r.name === name)
	if (!reading) throw new Error(name)
	return reading
}

describe("the voice pill", () => {
	test("listening: the line, mute and the ✕; no stop", async () => {
		const h = handlers()
		const screen = await render(<Pill reading={find("listening")} handlers={h} />)
		await expect.element(screen.getByText("Listening…")).toBeVisible()
		await screen.getByRole("button", { name: "Mute microphone" }).click()
		expect(h.onToggleMute).toHaveBeenCalledOnce()
		await screen.getByRole("button", { name: "End voice session" }).click()
		expect(h.onEnd).toHaveBeenCalledOnce()
		await expect
			.element(screen.getByRole("button", { name: "Stop Buna talking" }))
			.not.toBeInTheDocument()
	})

	test("muted reads as pressed and offers Unmute", async () => {
		const screen = await render(<Pill reading={find("muted")} handlers={handlers()} />)
		await expect
			.element(screen.getByRole("button", { name: "Unmute microphone" }))
			.toHaveAttribute("aria-pressed", "true")
	})

	test("speaking: the reply as it plays; tapping it or stop silences Buna", async () => {
		const h = handlers()
		const screen = await render(<Pill reading={find("speaking")} handlers={h} />)
		await screen.getByRole("button", { name: "Cherry tomatoes are on your list." }).click()
		await screen.getByRole("button", { name: "Stop Buna talking" }).click()
		expect(h.onSilence).toHaveBeenCalledTimes(2)
		await expect
			.element(screen.getByRole("button", { name: "Mute microphone" }))
			.not.toBeInTheDocument()
	})

	test("your own words are italic and keep their newest end", async () => {
		const screen = await render(<Pill reading={find("listening-words")} handlers={handlers()} />)
		const words = screen.getByText("add some cherry tomatoes for Friday's salad")
		await expect.element(words).toBeVisible()
		expect(getComputedStyle(words.element().parentElement as Element).fontStyle).toBe("italic")
	})

	// One render per test: unmounting and rendering again inside a test leaves vitest-browser-react's
	// later renders empty for the rest of the file.
	test("a lost line retries; mute goes away", async () => {
		const h = handlers()
		const lost = await render(<Pill reading={find("lost")} handlers={h} />)
		await lost.getByRole("button", { name: "Lost connection. Tap to retry." }).click()
		expect(h.onRetry).toHaveBeenCalledOnce()
		await expect
			.element(lost.getByRole("button", { name: "Mute microphone" }))
			.not.toBeInTheDocument()
	})

	test("a household without voice reads the reason and is not offered a retry", async () => {
		const off = await render(<Pill reading={find("unavailable")} handlers={handlers()} />)
		await expect
			.element(off.getByText("Voice isn't enabled for this household yet.", { exact: true }).last())
			.toBeVisible()
		await expect
			.element(off.getByRole("button", { name: /Voice isn't enabled/ }))
			.not.toBeInTheDocument()
	})

	test("with reduced motion, the line starts clear of the level dot that stands in for the glow", async () => {
		await cdp().send("Emulation.setEmulatedMedia", {
			features: [{ name: "prefers-reduced-motion", value: "reduce" }],
		})
		try {
			const screen = await render(<Pill reading={find("listening")} handlers={handlers()} />)
			const words = screen.getByText("Listening…").element()
			const pill = words.closest("[data-voice-pill]") as HTMLElement
			// The dot is drawn 16 px in, 3 px across; the words begin a clear gap after it.
			const inset = words.getBoundingClientRect().left - pill.getBoundingClientRect().left
			expect(inset).toBeGreaterThanOrEqual(26)
		} finally {
			await cdp().send("Emulation.setEmulatedMedia", { features: [] })
		}
	})

	test("out of minutes: the line opens Settings instead of trying again", async () => {
		const h = handlers()
		const reading = {
			name: "out",
			phase: { kind: "failed", reason: "outOfMinutes" },
			live: false,
		} as const
		const screen = await render(<Pill reading={reading} handlers={h} />)
		await screen.getByRole("button", { name: "You're out of voice minutes." }).click()
		expect(h.onPlan).toHaveBeenCalledOnce()
		expect(h.onRetry).not.toHaveBeenCalled()
	})

	test("the quiet warning reads in warning ink", async () => {
		const screen = await render(<Pill reading={find("ending-soon")} handlers={handlers()} />)
		await expect
			.element(screen.getByText("Voice ends soon.", { exact: true }))
			.toHaveClass(/text-warning-ink/)
	})
})

/** Relative to this file; the repo's /shots/ is git-ignored. */
const SHOTS_DIR = import.meta.env.VITE_VOICE_SHOTS ? "../../../../shots/voice" : undefined

describe.runIf(Boolean(SHOTS_DIR))("voice pill and face shots", () => {
	for (const scheme of ["light", "dark"] as const) {
		for (const width of [390, 1440]) {
			test(`gallery ${width} ${scheme}`, async () => {
				await cdp().send("Emulation.setEmulatedMedia", {
					features: [{ name: "prefers-color-scheme", value: scheme }],
				})
				await page.viewport(width, 1200)
				document.body.style.background = "var(--color-background)"
				await render(
					<div className="flex flex-col gap-md bg-background p-lg">
						{READINGS.map((reading) => (
							<div key={reading.name} className="flex max-w-xl items-center gap-md">
								<span className="w-28 shrink-0 text-caption text-label-secondary">
									{reading.name}
								</span>
								<div className="min-w-0 flex-1">
									<Pill reading={reading} handlers={handlers()} />
								</div>
							</div>
						))}
						<div className="flex items-center gap-lg">
							{(["connecting", "listening", "working", "speaking"] as const).map((reading) => (
								<span
									key={reading}
									className="material-chrome grid size-14 place-items-center rounded-full [box-shadow:var(--shadow-bar),var(--shadow-hairline)]"
								>
									<VoiceFaceView size={56} reading={reading} level={() => 0.6} />
								</span>
							))}
							<span className="material-chrome grid size-14 place-items-center rounded-full">
								<VoiceFaceView size={56} reading="failed" glyph="settings" />
							</span>
						</div>
					</div>,
				)
				await new Promise((resolve) => setTimeout(resolve, 600))
				await page.screenshot({
					path: `${SHOTS_DIR}/voice-pill-gallery-${width}-${scheme}.png`,
					element: document.body,
				})
				await cdp().send("Emulation.setEmulatedMedia", { features: [] })
			})
		}
	}
})
