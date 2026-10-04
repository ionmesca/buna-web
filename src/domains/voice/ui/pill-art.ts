// The Chat pill's glow (native AskPillGlow): a soft green band along the pill's edge that breathes
// on three slow periods and swells with the voice, and, while Buna works, one comet lapping the
// edge every 2.6 s. Quiet warning: the band turns warning ink at 30%.
import type { Frame } from "./canvas"

const PULSE_PERIODS_MS = [2600, 4600, 5500]
const BAND = 14
const LAP_MS = 2600
const TAIL = 0.3

export type GlowMood = "live" | "working" | "quiet" | "off"

function capsule(ctx: CanvasRenderingContext2D, width: number, height: number, inset: number) {
	const r = height / 2 - inset
	ctx.beginPath()
	ctx.roundRect(inset, inset, width - inset * 2, height - inset * 2, r)
}

function breath(t: number): number {
	const sum = PULSE_PERIODS_MS.reduce((acc, p) => acc + Math.sin((t / p) * Math.PI * 2), 0)
	return 0.5 + sum / (PULSE_PERIODS_MS.length * 2)
}

export function drawPillGlow(frame: Frame, mood: GlowMood, level: number): void {
	if (mood === "off") return
	const { ctx, width, height, t, color } = frame
	const tint = color(mood === "quiet" ? "--color-warning-ink" : "--color-voice-material-mint")
	const strength = mood === "quiet" ? 0.3 : 0.35 + 0.25 * breath(t) + 0.4 * Math.min(level, 1)
	ctx.save()
	capsule(ctx, width, height, 0.75)
	ctx.clip()
	ctx.strokeStyle = tint
	ctx.shadowColor = tint
	ctx.shadowBlur = BAND
	ctx.globalAlpha = strength
	ctx.lineWidth = 1.5
	capsule(ctx, width, height, 0.75)
	ctx.stroke()
	ctx.restore()
	if (mood === "working") drawPillComet(frame, tint)
}

function drawPillComet({ ctx, width, height, t }: Frame, tint: string) {
	const r = height / 2 - 1
	const perimeter = 2 * (width - height) + Math.PI * 2 * r
	const head = ((t % LAP_MS) / LAP_MS) * perimeter
	const tail = perimeter * TAIL
	const steps = 12
	ctx.save()
	ctx.strokeStyle = tint
	ctx.lineCap = "round"
	for (let i = 0; i < steps; i++) {
		const piece = tail / steps
		const fade = 1 - i / steps
		ctx.globalAlpha = fade
		ctx.lineWidth = 1.6 * (0.4 + 0.6 * fade)
		ctx.shadowColor = tint
		ctx.shadowBlur = i === 0 ? 5 : 0
		ctx.setLineDash([piece, perimeter])
		ctx.lineDashOffset = -(head - piece * (i + 1))
		capsule(ctx, width, height, 1)
		ctx.stroke()
	}
	ctx.restore()
}
