// This Buna (the owner of a self-hosted Buna only): Setup, AI and keys, Email. Status only (ADR
// 0011): a key is "Set on the server" or "Not set"; the browser never sees a key, a prefix or a
// masked value. Each card carries the one command that sets it where Buna was deployed.

import { Icon } from "@/design-system/icons/Icon"
import { SetupCard, useSetupProgress, useSetupStatus } from "@/domains/household"
import { emailCard, type KeyCard, keyCards } from "../rules"
import { CopyField } from "./copy"
import { Lede } from "./parts"
import { Loaded } from "./states"

/** What the server says about the key itself: set, not set, or (when it reports two together) unknown. */
function StatusPill({ state }: { state: KeyCard["state"] }) {
	return state === "set" ? (
		<span className="flex shrink-0 items-center gap-xs rounded-capsule bg-success-surface px-sm py-0.5 text-caption text-success-ink">
			<Icon name="done" active />
			Set on the server
		</span>
	) : (
		<span className="shrink-0 rounded-capsule bg-muted px-sm py-0.5 text-caption text-label-secondary">
			{state === "unknown" ? "Unknown" : "Not set"}
		</span>
	)
}

function KeyCardView({ card }: { card: KeyCard }) {
	return (
		<section
			aria-label={card.provider}
			className="flex flex-col gap-md rounded-card bg-card p-lg shadow-[var(--shadow-hairline),var(--shadow-top-light)]"
		>
			<div className="flex items-start gap-md">
				<div className="flex min-w-0 flex-1 flex-col">
					<h3 className="text-row-title text-label-primary">
						{card.provider}
						{card.optional ? <span className="text-label-secondary"> · Optional</span> : null}
					</h3>
					<p className="text-subtitle text-label-secondary text-pretty">{card.job}</p>
				</div>
				<StatusPill state={card.state} />
			</div>
			<p className="flex flex-wrap items-center gap-xs text-subtitle text-label-secondary">
				<span>Unlocks</span>
				{card.unlocks.map((thing) => (
					<span
						key={thing}
						className="rounded-capsule bg-muted px-sm py-0.5 text-caption text-label-primary"
					>
						{thing}
					</span>
				))}
			</p>
			<div className="flex flex-col gap-sm">
				<p className="text-subtitle text-label-secondary text-pretty">
					{card.line
						? card.line
						: card.set
							? `From ${card.envName} in your Convex deployment. To change it, run this where you deployed Buna.`
							: "Run this where you deployed Buna, with your key in place of the placeholder."}
				</p>
				<CopyField text={card.command} label={`Copy the ${card.provider} command`} />
				{card.also?.map((step, index) => (
					<div key={step.command} className="flex flex-col gap-sm pt-xs">
						<p className="text-subtitle text-label-secondary text-pretty">{step.note}</p>
						<CopyField
							text={step.command}
							label={`Copy the ${card.provider} command ${index + 2}`}
						/>
					</div>
				))}
				{card.set ? null : (
					<a
						href={card.getKeyAt}
						target="_blank"
						rel="noopener noreferrer"
						className="flex items-center gap-xs self-start text-subtitle text-label-primary underline underline-offset-2"
					>
						Get {/^[AEIOU]/.test(card.provider) ? "an" : "a"} {card.provider} key
						<Icon name="external" />
					</a>
				)}
			</div>
		</section>
	)
}

/** The intro says how far setup has got (the checklist below is the rows alone). */
function setupIntro(progress: { done: number; total: number } | null): string {
	if (!progress) return "What this Buna needs to work fully."
	if (progress.done >= progress.total) return "Everything this Buna needs is set up."
	return `What this Buna needs to work fully. ${progress.done} of ${progress.total} done.`
}

export function SetupSection() {
	const progress = useSetupProgress()
	return (
		<>
			<Lede>{setupIntro(progress)}</Lede>
			<SetupCard placement="settings" />
		</>
	)
}

export function KeysSection() {
	const setup = useSetupStatus()
	return (
		<>
			<Lede>
				Buna runs on your own API keys. They stay on your server, never in this browser, and only
				you, the owner, can see this page.
			</Lede>
			<Loaded value={setup} rows={3}>
				{(flags) =>
					flags ? keyCards(flags).map((card) => <KeyCardView key={card.id} card={card} />) : null
				}
			</Loaded>
		</>
	)
}

export function EmailSection() {
	const setup = useSetupStatus()
	return (
		<>
			<Lede>
				Buna sends invites and password resets through Resend. Without it, invites are links you
				share yourself, and a forgotten password needs you to reset it.
			</Lede>
			<Loaded value={setup} rows={2}>
				{(flags) => (flags ? <KeyCardView card={emailCard(flags)} /> : null)}
			</Loaded>
		</>
	)
}
