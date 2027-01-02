// What Chat opens with (opening.ts), and the gates. Open: the next dinner, and three things to ask, each a tap.
// Gates name the role, not a person (docs/decisions/2026-10-04-s8-gate-copy.md): the instance
// owner gets the door to Settings, everyone else learns who can open it.

import type { CSSProperties } from "react"
import { useBackend } from "@/backend"
import { cn } from "@/design-system/cn"
import { EmptyState } from "@/design-system/components/EmptyState"
import { RoundDish } from "@/design-system/components/RoundDish"
import { SkeletonBlock, SkeletonText } from "@/design-system/components/Skeleton"
import { Button } from "@/design-system/primitives/button"
import { useHousehold, useInstanceStatus } from "@/domains/household"
import { longestWord } from "@/lib/longest-word"
import type { ChatGate } from "../data"
import { type Dish, useDishes } from "../dishes"
import { openingOf } from "../opening"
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

const SHADOW = "drop-shadow-[0_8px_12px_rgb(0_0_0/.12)]"

/** The dish Chat opens with; without one, the pan it could be cooked in. */
function Hero({ dish }: { dish?: Dish }) {
	const open = useOpenInApp()
	const size = "size-[min(15rem,26dvh)] desktop:size-44"
	if (!dish)
		return <img src="/art/table/pan.webp" alt="" className={cn("object-contain", size, SHADOW)} />
	const { large, ...picture } = dish.picture
	const meal = dish.dishId ? `${dish.slotId}:${dish.dishId}` : dish.slotId
	return (
		<button
			type="button"
			aria-label={`Open ${dish.title}`}
			onClick={() => open(`/plan?meal=${encodeURIComponent(meal)}`)}
			className="press-scale rounded-full"
		>
			<RoundDish
				picture={{ ...picture, cutoutUrl: large ?? picture.cutoutUrl }}
				className={cn(size, SHADOW)}
			/>
		</button>
	)
}
/** `asked`: this household has talked to Buna before. */
export function EmptyRoom({ asked, onAsk }: { asked: boolean; onAsk(prompt: string): void }) {
	const { clock } = useBackend()
	const dishes = useDishes()
	if (dishes.status === "loading") return null
	const { title, dish, asks } = openingOf(
		dishes.status === "ready" ? dishes.data : [],
		clock.now(),
		asked,
	)
	return (
		<div data-chat-empty className="flex flex-1 flex-col items-center justify-center gap-xl py-xl">
			<div className="flex max-w-full flex-col items-center gap-lg px-xl text-center">
				<Hero dish={dish} />
				{/* Large letters are a little less large before one of its words breaks. */}
				<h2
					style={{ "--word": longestWord(title) } as CSSProperties}
					className="max-w-full text-balance text-[length:min(var(--text-title),max(1.5rem,calc((100vw-2.5rem)/(var(--word)*0.58))))] leading-[1.2143] font-bold tracking-[-0.0071em] text-label-primary [overflow-wrap:anywhere]"
				>
					{title}
				</h2>
			</div>
			<Suggestions
				asks={asks.map(({ says, icon }) => ({ id: says, says, icon }))}
				onPick={onAsk}
				className="max-w-md px-lg"
			/>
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
