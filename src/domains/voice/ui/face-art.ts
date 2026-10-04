// The "+" circle's live face, drawn on its canvas (native HoneyWaveform + the working comet). Pure
// drawing: sizes come from native (5 bars, 3 wide, 3 apart, rest 7, peak 24; comet one lap every
// 2.6 s, tail 0.30 of the lap, core 1.6, halo 5).
import type { Frame } from "./canvas"
import type { FaceReading } from "./readings"

const BAR = { count: 5, width: 3, gap: 3, rest: 7, reach: 17, quiet: 0.06, beatMs: 220 }
const STOPS = [
	"--color-voice-activity-1",
	"--color-voice-activity-2",
	"--color-voice-activity-3",
	"--color-voice-activity-4",
	"--color-voice-material-mint",
]
/** Four bar patterns the waveform steps through while sound is coming in. */
const PATTERNS = [
	[0.55, 0.85, 1, 0.7, 0.45],
	[0.75, 0.6, 0.9, 1, 0.6],
	[0.5, 1, 0.7, 0.85, 0.75],
	[0.85, 0.7, 0.6, 0.9, 1],
]
const COMET = { lapMs: 2600, tail: 0.3, core: 1.6, halo: 5 }

function bar(ctx: CanvasRenderingContext2D, x: number, cy: number, h: number) {
	ctx.beginPath()
	ctx.roundRect(x, cy - h / 2, BAR.width, h, BAR.width / 2)
	ctx.fill()
}

export function drawBars(frame: Frame, reading: FaceReading, level: number): void {
	const { ctx, width, height, t, color } = frame
	const span = BAR.count * BAR.width + (BAR.count - 1) * BAR.gap
	const left = (width - span) / 2
	const cy = height / 2
	const loud = (reading === "listening" || reading === "speaking") && level >= BAR.quiet
	const pattern = PATTERNS[Math.floor(t / BAR.beatMs) % PATTERNS.length] ?? PATTERNS[0]
	for (let i = 0; i < BAR.count; i++) {
		const neutral = reading === "connecting"
		ctx.fillStyle = color(neutral ? "--color-label-secondary" : (STOPS[i] ?? STOPS[0] ?? ""))
		ctx.globalAlpha = loud ? 1 : 0.6
		const weight = pattern?.[i] ?? 1
		const h = loud ? BAR.rest + weight * BAR.reach * Math.min(level, 1) : BAR.rest
		bar(ctx, left + i * (BAR.width + BAR.gap), cy, h)
	}
	ctx.globalAlpha = 1
}

/** A bright head travelling round the circle's edge with a fading tail. */
export function drawComet(frame: Frame): void {
	const { ctx, width, height, t, color } = frame
	const radius = Math.min(width, height) / 2 - COMET.halo / 2
	const head = -Math.PI / 2 + ((t % COMET.lapMs) / COMET.lapMs) * Math.PI * 2
	const tail = COMET.tail * Math.PI * 2
	const steps = 24
	ctx.lineCap = "round"
	ctx.strokeStyle = color("--color-voice-material-mint")
	ctx.shadowColor = ctx.strokeStyle
	for (let i = 0; i < steps; i++) {
		const from = head - tail * ((i + 1) / steps)
		const to = head - tail * (i / steps)
		const fade = 1 - i / steps
		ctx.globalAlpha = fade
		ctx.lineWidth = COMET.core * (0.4 + 0.6 * fade)
		ctx.shadowBlur = i === 0 ? COMET.halo : 0
		ctx.beginPath()
		ctx.arc(width / 2, height / 2, radius, from, to)
		ctx.stroke()
	}
	ctx.globalAlpha = 1
	ctx.shadowBlur = 0
}

/** Reduced motion: a still dot whose strength follows the level (nothing moves). */
export function drawLevelDot(frame: Frame, level: number, x: number, y: number): void {
	const { ctx, color } = frame
	ctx.fillStyle = color("--color-voice-activity-1")
	ctx.globalAlpha = 0.25 + 0.75 * Math.min(Math.max(level, 0), 1)
	ctx.beginPath()
	ctx.arc(x, y, 3, 0, Math.PI * 2)
	ctx.fill()
	ctx.globalAlpha = 1
}
