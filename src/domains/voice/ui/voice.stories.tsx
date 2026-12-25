// Talking to Buna: the face and the pill in every reading, the reply capsule and the first-use
// consent. All of it is drawn from props, so no story opens a microphone.
import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, screen, waitFor } from "storybook/test"
import { DemoParts, Gallery, State } from "../../../../fixtures/household/demo-world"
import type { VoicePhase } from "../machine"
import { ConsentSheet } from "./ConsentSheet"
import { type CapsuleContent, ReplyCapsuleView } from "./ReplyCapsule"
import type { FaceReading } from "./readings"
import { VoiceDockView } from "./VoiceDock"
import { VoiceFaceView } from "./VoiceFace"
import { VoicePillView } from "./VoicePill"

const meta = { title: "Voice" } satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

const nothing = () => {}
const half = () => 0.5

const READINGS: FaceReading[] = ["rest", "connecting", "listening", "working", "speaking", "failed"]
export const Faces: Story = {
	render: () => (
		<div className="flex flex-wrap gap-xl">
			{READINGS.map((reading) => (
				<State key={reading} name={reading}>
					<VoiceFaceView size={56} reading={reading} level={half} />
				</State>
			))}
		</div>
	),
}

/** Where the app's own chrome is hidden (Cook, Done): the face, and Mute and End behind it. */
export const Docked: Story = {
	render: () => {
		const view = { level: half, live: true, muted: false, onToggleMute: nothing, onEnd: nothing }
		return (
			<Gallery>
				<State name="At rest">
					<VoiceDockView {...view} reading="listening" />
				</State>
				<State name="Tapped">
					<VoiceDockView {...view} reading="listening" startsOpen />
				</State>
				<State name="Muted">
					<VoiceDockView {...view} reading="listening" muted startsOpen />
				</State>
				<State name="Failed">
					<VoiceDockView {...view} reading="failed" live={false} />
				</State>
			</Gallery>
		)
	},
}

const PHASES: Array<[string, VoicePhase]> = [
	["Connecting", { kind: "connecting" }],
	["Listening", { kind: "listening", words: "" }],
	["Hearing", { kind: "listening", words: "what can I make with the spinach and the" }],
	["Working", { kind: "working" }],
	["Speaking", { kind: "speaking", text: "Dal, in about half an hour." }],
	["Reconnecting", { kind: "reconnecting" }],
	["Ending soon", { kind: "endingSoon" }],
	["Lost", { kind: "lost" }],
	["No microphone", { kind: "failed", reason: "micBlocked" }],
	["Out of minutes", { kind: "failed", reason: "outOfMinutes" }],
]
export const Pills: Story = {
	render: () => (
		<Gallery>
			{PHASES.map(([name, phase]) => (
				<State key={name} name={name}>
					<VoicePillView
						phase={phase}
						live={phase.kind !== "failed" && phase.kind !== "lost"}
						muted={false}
						level={half}
						onSilence={nothing}
						onRetry={nothing}
						onPlan={nothing}
						onToggleMute={nothing}
						onEnd={nothing}
					/>
				</State>
			))}
		</Gallery>
	),
}

// The capsule floats at the foot of the page, so each kind has a story to itself.
const capsule = (content: CapsuleContent): Story => ({
	render: () => (
		<DemoParts>
			<ReplyCapsuleView
				content={content}
				onOpenChat={nothing}
				onRetry={nothing}
				onPlan={nothing}
				onDismiss={nothing}
			/>
		</DemoParts>
	),
})
export const CapsuleReply = capsule({
	kind: "reply",
	text: "Dal, in about half an hour. You have everything but limes.",
})
export const CapsuleNotice = capsule({
	kind: "notice",
	text: "Limes are on the list.",
	openChat: true,
})
export const CapsuleProblem = capsule({
	kind: "problem",
	text: "The connection dropped.",
	retry: true,
})
export const CapsuleOutOfMinutes = capsule({
	kind: "problem",
	text: "You're out of voice minutes.",
	retry: false,
	plan: true,
})

export const Consent: Story = {
	render: () => <ConsentSheet open onAccept={nothing} onDecline={nothing} />,
	play: () => waitFor(() => expect(screen.getByRole("dialog")).toBeVisible()),
}
