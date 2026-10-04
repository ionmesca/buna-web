// The one-time voice disclosure (native VoiceConsentSheet; ux-decisions 2026-07-06, verbatim).
// Shown before the first call on this device; "Start talking" records it and starts the call in
// the same tap (so the microphone prompt follows the tap), "Not now" starts nothing.

import { useRef } from "react"
import { Icon, type IconName } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/design-system/primitives/dialog"

export const PRIVACY_URL = "https://heybuna.com/privacy"

const POINTS: Array<{ icon: IconName; text: string }> = [
	{
		icon: "voice",
		text: "Buna sends what you say to OpenAI. It listens, works out what you need, and speaks back.",
	},
	{ icon: "household", text: "Buna doesn't keep recordings of your voice." },
	{
		icon: "transcript",
		text: "What you say and what Buna says back are saved to your household chat, so Buna remembers.",
	},
]

export interface ConsentSheetProps {
	open: boolean
	onAccept(): void
	onDecline(): void
}

export function ConsentSheet({ open, onAccept, onDecline }: ConsentSheetProps) {
	// The sheet opens on its title, so a reader hears the disclosure before any choice.
	const title = useRef<HTMLHeadingElement>(null)
	return (
		<Dialog open={open} onOpenChange={(next) => (next ? undefined : onDecline())}>
			<DialogContent className="gap-xl px-xl pt-xl" data-voice-consent="" initialFocus={title}>
				<span className="grid size-16 place-items-center rounded-full bg-muted text-label-primary">
					<Icon name="voice" size="chrome" />
				</span>
				<DialogTitle ref={title} tabIndex={-1} className="text-title outline-none">
					Talking to Buna
				</DialogTitle>
				<ul className="flex flex-col gap-lg">
					{POINTS.map((point) => (
						<li key={point.icon} className="flex items-start gap-md">
							<span className="flex w-6 shrink-0 justify-center pt-0.5 text-action-quiet">
								<Icon name={point.icon} size="sm" />
							</span>
							<span className="text-body text-label-primary text-pretty">{point.text}</span>
						</li>
					))}
				</ul>
				<a
					href={PRIVACY_URL}
					target="_blank"
					rel="noopener noreferrer"
					className="self-start rounded-chip text-action-ordinary text-subtitle underline underline-offset-2"
				>
					Read our Privacy Policy
				</a>
				<div className="flex flex-col gap-xs">
					<Button
						variant="affirmative"
						className="min-h-13 rounded-card text-row-title"
						onClick={onAccept}
					>
						Start talking
					</Button>
					<DialogClose render={<Button variant="quiet" className="text-subtitle" />}>
						Not now
					</DialogClose>
				</div>
			</DialogContent>
		</Dialog>
	)
}
