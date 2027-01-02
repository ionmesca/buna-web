// The empty room (native AgentChatView's empty state) and the gates. Empty: the sparkle, "Ask
// Buna", and ready-to-send prompts: today's nudges, then examples of what can be asked.
// Gates name the role, not a person (docs/decisions/2026-10-04-s8-gate-copy.md): the instance
// owner gets the door to Settings, everyone else learns who can open it.

import { EmptyState } from "@/design-system/components/EmptyState"
import { SkeletonBlock, SkeletonText } from "@/design-system/components/Skeleton"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import { useHousehold, useInstanceStatus } from "@/domains/household"
import { type ChatGate, type ProactiveSignal, useProactiveSignals } from "../data"
import { useOpenInApp } from "./ChatLink"
import { Suggestions } from "./Suggestions"

/** A slow first load: the thread's shape (a question, a reply, again), never an empty claim. */
export function ThreadSkeleton() {
	return (
		<div aria-hidden="true" className="flex flex-col gap-xxl px-xl pt-md desktop:px-lg">
			<SkeletonBlock className="ms-auto h-11 w-3/5 rounded-row" />
			<SkeletonText lines={3} />
			<SkeletonBlock className="ms-auto h-11 w-2/5 rounded-row" />
			<SkeletonText lines={2} />
		</div>
	)
}

/** What can be asked here, in the words to ask it: one of them is no matter of planning. */
const EXAMPLES = [
	"What can you do?",
	"What can I cook in 20 minutes?",
	"My sauce is too salty, what now?",
]

export function EmptyRoom({ onAsk }: { onAsk(prompt: string): void }) {
	const signals = useProactiveSignals(false)
	const nudges: ProactiveSignal[] = signals.status === "ready" ? signals.data : []
	// Native's idle hero: centred in the room, the title at the large-title size. Today's nudges come first, and
	// examples fill up to three, so somebody new finds out what to ask (never the examples alone for a blink).
	const asks = [
		...nudges.map(({ id, message, suggestedPrompt }) => ({
			id,
			says: message,
			asks: suggestedPrompt,
		})),
		...EXAMPLES.map((example) => ({ id: example, says: example, asks: example })),
	].slice(0, Math.max(EXAMPLES.length, nudges.length))
	return (
		<div data-chat-empty className="flex flex-1 flex-col items-center justify-center gap-xl py-xl">
			<div className="flex flex-col items-center gap-sm px-xl text-center">
				{/* Native draws the glyph at 32 pt: the icon's 1.3 em box on a 32 / 1.3 px font. */}
				<span className="text-[calc(32px/1.3)] text-label-secondary">
					<Icon name="sparkles" />
				</span>
				<h2 className="text-title text-label-primary">Ask Buna</h2>
			</div>
			{signals.status === "loading" ? null : (
				<Suggestions
					asks={asks.map(({ id, says }) => ({ id, says, icon: "sparkles" }))}
					onPick={(id) => onAsk(asks.find((ask) => ask.id === id)?.asks ?? id)}
					className="max-w-md px-lg"
				/>
			)}
		</div>
	)
}

interface GateCopy {
	title: string
	owner: string
	member: string
}

const GATES: Record<Exclude<ChatGate, "open">, GateCopy> = {
	off: {
		title: "Ask Buna isn't on yet",
		owner:
			"Ask Buna needs an OpenRouter key. Once it has one, it can plan meals and change the list for you.",
		member: "Whoever runs this Buna can turn it on in Settings.",
	},
	quota: {
		title: "Ask Buna has used this month's messages",
		owner: "It's back when the allowance resets, or with a bigger plan in Settings.",
		member: "It's back when the allowance resets. Everything else keeps working.",
	},
	not_entitled: {
		title: "Ask Buna isn't part of this plan",
		owner: "Change the plan in Settings to use it.",
		member: "Whoever runs this Buna can change that in Settings.",
	},
}

/**
 * Whether this person can act on the gate (member copy until it answers). A key is the install
 * owner's (S10); on Buna Cloud a plan is the household owner's, and there is no key to set.
 */
export function useGateOwner(gate: ChatGate): boolean {
	const instance = useInstanceStatus()
	const household = useHousehold()
	if (instance.status !== "ready") return false
	if (gate === "off") return instance.data.isInstanceOwner
	if (instance.data.edition === "cloud")
		return household.status === "ready" && household.data?.isOwner === true
	return instance.data.isInstanceOwner
}

/** Where a gate's button goes: the key for a Buna that has none, the plan for one that ran out. */
const GATE_TARGET: Record<Exclude<ChatGate, "open">, string> = {
	off: "/settings/keys",
	quota: "/settings/plan?limit=messages",
	not_entitled: "/settings/plan",
}

interface GateProps {
	gate: Exclude<ChatGate, "open">
	owner: boolean
	/** Under a conversation, where the field was: one line and its way out. */
	brief?: boolean
}

export function Gate({ gate, owner, brief }: GateProps) {
	const open = useOpenInApp()
	const copy = GATES[gate]
	if (brief)
		return (
			<div className="flex shrink-0 items-center justify-between gap-md px-xl pt-md pb-lg text-subtitle text-label-secondary">
				{copy.title}
				{owner ? (
					<Button size="sm" onClick={() => open(GATE_TARGET[gate])}>
						Open Settings
					</Button>
				) : null}
			</div>
		)
	return (
		<EmptyState
			icon="sparkles"
			title={copy.title}
			message={owner ? copy.owner : copy.member}
			className="pt-16"
			action={
				owner ? (
					// AI and keys holds the OpenRouter key (S10); Settings › Plan says what ran out and what helps.
					<Button variant="affirmative" onClick={() => open(GATE_TARGET[gate])}>
						{gate === "off" ? "Set up Ask Buna" : "Open Settings"}
					</Button>
				) : undefined
			}
		/>
	)
}
