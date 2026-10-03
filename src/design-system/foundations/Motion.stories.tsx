import type { Meta, StoryObj } from "@storybook/react-vite"
import { useLayoutEffect, useRef, useState } from "react"
import { expect, userEvent, within } from "storybook/test"
import { settle } from "../tokens/tokens.gen"

// Every motion token, replayable. Springs are the native SwiftUI springs as a CSS linear() curve
// paired with their settle time; durations are the native Motion values. Turn on Reduce Motion in
// the OS and replay: movement becomes a 150 ms fade-length step, and the measured column shows it.

type Track = { name: string; duration: string; easing: string; note: string }

const SPRINGS: Track[] = Object.keys(settle).map((name) => ({
	name,
	duration: `--dur-${name}`,
	easing: name === "spring-progress" ? "--ease-progress" : "--ease-snappy",
	note:
		name === "spring-progress" ? "progress ring and rank bars" : "native .snappy for this duration",
}))

const CURVES: Track[] = [
	{ name: "press", duration: "--dur-press", easing: "--ease-out", note: "press feedback" },
	{ name: "hover", duration: "--dur-hover", easing: "--ease-out", note: "pointer hover (web)" },
	{ name: "color", duration: "--dur-color", easing: "--ease-in-out", note: "colour changes" },
	{ name: "popover", duration: "--dur-popover", easing: "--ease-enter", note: "menus, popovers" },
	{ name: "dialog", duration: "--dur-dialog", easing: "--ease-enter", note: "dialogs" },
	{ name: "sheet", duration: "--dur-sheet", easing: "--ease-drawer", note: "sheets and drawers" },
	{
		name: "tally-draw",
		duration: "--dur-tally-draw",
		easing: "--ease-draw",
		note: "Done tally stroke",
	},
	{
		name: "highlight-fade",
		duration: "--dur-highlight-fade",
		easing: "--ease-out",
		note: "change highlight fading out",
	},
]

function Row({ track, on }: { track: Track; on: boolean }) {
	const dot = useRef<HTMLSpanElement>(null)
	const [measured, setMeasured] = useState("")
	useLayoutEffect(() => {
		if (dot.current) setMeasured(getComputedStyle(dot.current).transitionDuration)
	}, [])
	return (
		<div className="grid grid-cols-[1fr_auto] items-center gap-x-md gap-y-xs border-t border-divider py-sm sm:grid-cols-[180px_1fr_90px]">
			<div className="flex flex-col">
				<code className="text-caption">{track.name}</code>
				<span className="text-caption text-label-secondary">{track.note}</span>
			</div>
			<span className="tabular text-right text-caption text-label-secondary sm:order-last">
				{measured}
			</span>
			<div className="@container relative col-span-2 h-6 rounded-capsule bg-muted sm:col-span-1">
				<span
					ref={dot}
					data-track={track.name}
					className="absolute top-1 left-1 size-4 rounded-full bg-action-affirmative transition-[translate]"
					style={{
						transitionDuration: `var(${track.duration})`,
						transitionTimingFunction: `var(${track.easing})`,
						translate: on ? "calc(100cqw - 24px) 0" : "0 0",
					}}
				/>
			</div>
		</div>
	)
}

function MotionTokens({ tracks }: { tracks: Track[] }) {
	const [on, setOn] = useState(false)
	return (
		<div className="flex max-w-3xl flex-col gap-sm">
			<button
				type="button"
				onClick={() => setOn((v) => !v)}
				className="w-fit rounded-capsule bg-card px-lg py-sm text-tab shadow-hairline transition-[background-color] duration-(--dur-hover) hover:bg-fill-hover"
			>
				Replay
			</button>
			<div>
				{tracks.map((t) => (
					<Row key={t.name} track={t} on={on} />
				))}
			</div>
		</div>
	)
}

const meta = {
	title: "Foundations/Motion",
	component: MotionTokens,
	args: { tracks: SPRINGS },
} satisfies Meta<typeof MotionTokens>

export default meta
type Story = StoryObj<typeof meta>

export const Springs: Story = {
	play: async ({ canvasElement }) => {
		const press = canvasElement.querySelector<HTMLElement>('[data-track="snappy-press"]')
		const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches
		await expect(getComputedStyle(press as HTMLElement).transitionDuration).toBe(
			reduced ? "0.15s" : `${settle["snappy-press"] / 1000}s`,
		)
		await userEvent.click(within(canvasElement).getByRole("button", { name: "Replay" }))
	},
}

export const Curves: Story = { args: { tracks: CURVES } }
