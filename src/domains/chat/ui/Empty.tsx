// The empty room (native AgentChatView's empty state) and the gates. Empty: the sparkle, "Ask
// Buna", and today's nudges as ready-to-send prompts, or one teaching line when there are none.
// Gates name the role, not a person (docs/decisions/2026-10-04-s8-gate-copy.md): the instance
// owner gets the door to Settings, everyone else learns who can open it.

import { cn } from "@/design-system/cn"
import { EmptyState } from "@/design-system/components/EmptyState"
import { SkeletonBlock, SkeletonText } from "@/design-system/components/Skeleton"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import { useHousehold, useInstanceStatus } from "@/domains/household"
import { type ChatGate, type ProactiveSignal, useProactiveSignals } from "../data"
import { useOpenInApp } from "./ChatLink"

/** A slow first load: the thread's shape (a question, a reply, again), never an empty claim. */
export function ThreadSkeleton({ inset = true }: { inset?: boolean }) {
	return (
		<div aria-hidden="true" className={cn("flex flex-col gap-xl pt-md", inset && "px-lg")}>
			<SkeletonBlock className="ms-auto h-11 w-3/5 rounded-[22px]" />
			<SkeletonText lines={3} />
			<SkeletonBlock className="ms-auto h-11 w-2/5 rounded-[22px]" />
			<SkeletonText lines={2} />
		</div>
	)
}

export function EmptyRoom({ onAsk }: { onAsk(prompt: string): void }) {
	const signals = useProactiveSignals(false)
	const nudges: ProactiveSignal[] = signals.status === "ready" ? signals.data : []
	// Native's idle hero: centred in the room, the title at the large-title size, and the nudges in
	// place of the teaching line when there are any (never both, never the line for a blink first).
	const teach = signals.status !== "loading" && nudges.length === 0
	return (
		<div data-chat-empty className="flex flex-1 flex-col items-center justify-center gap-xl py-xl">
			<div className="flex flex-col items-center gap-sm px-xl text-center">
				{/* Native draws the glyph at 32 pt: the icon's 1.3 em box on a 32 / 1.3 px font. */}
				<span className="text-[calc(32px/1.3)] text-label-secondary">
					<Icon name="sparkles" />
				</span>
				<h2 className="text-title text-label-primary">Ask Buna</h2>
				{teach ? (
					<p className="max-w-[34ch] text-balance text-subtitle text-label-secondary">
						Plan meals, build the list, ask what's for dinner.
					</p>
				) : null}
			</div>
			{nudges.length > 0 ? (
				<ul aria-label="Suggestions" className="flex w-full max-w-md flex-col gap-sm px-lg">
					{nudges.map((nudge) => (
						<li key={nudge.id}>
							<button
								type="button"
								onClick={() => onAsk(nudge.suggestedPrompt)}
								className="flex min-h-(--touch-target) w-full cursor-pointer items-center gap-sm rounded-card bg-card px-lg py-sm text-left text-subtitle text-label-primary shadow-hairline transition-[scale] duration-(--dur-press) ease-out hover:bg-fill-hover active:scale-(--press-scale)"
							>
								<Icon name="sparkles" size="sm" className="shrink-0 text-label-secondary" />
								<span className="flex-1">{nudge.message}</span>
							</button>
						</li>
					))}
				</ul>
			) : null}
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

export function Gate({ gate, owner }: { gate: Exclude<ChatGate, "open">; owner: boolean }) {
	const open = useOpenInApp()
	const copy = GATES[gate]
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
