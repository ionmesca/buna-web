// What voice says off Chat (native VoiceReplyCapsule, voice-reply-capsule.md): Buna's reply as it
// plays, two lines at most, lingering 2 s after; the whole capsule opens Chat. It also carries the
// two things a person must not miss while away from Chat: a call that failed or is not available
// (with Retry when trying helps), and a call the browser ended in the background. VoiceHost
// announces those two through its own status line; the reply stays quiet (the chat thread keeps it).

import { cn } from "@/design-system/cn"
import { IconButton } from "@/design-system/components/IconButton"
import { Icon } from "@/design-system/icons/Icon"

export type CapsuleContent =
	| { kind: "reply"; text: string }
	/** `openChat` false in Chat itself, where the door would lead nowhere. */
	| { kind: "notice"; text: string; openChat: boolean }
	/** `plan`: out of voice minutes, so the door is Settings › Plan instead of Try again. */
	| { kind: "problem"; text: string; retry: boolean; plan?: true }

export interface ReplyCapsuleViewProps {
	content: CapsuleContent
	onOpenChat(): void
	onRetry(): void
	onPlan(): void
	onDismiss(): void
}

// Above the tab bar, and above what a page floats at its own bottom edge: Chat publishes how far its
// composer reaches up the viewport as --chat-composer-clear (src/domains/chat/ui/Call.tsx), Cook the
// same for its timers and Next as --cook-stack-clear (src/domains/cook/ui/CookWheel.tsx). Centred on
// the content column (shell.css), which in Cook is the window beside its ingredients.
const PLACE = cn(
	"pointer-events-none fixed inset-x-6 z-40 flex justify-center",
	"bottom-[max(calc(var(--chrome-bottom-inset)+env(safe-area-inset-bottom)+var(--chrome-height)+var(--pill-room,0px)+var(--spacing-md)),calc(var(--chat-composer-clear,0px)+var(--spacing-md)),calc(var(--cook-stack-clear,0px)+var(--spacing-md)))]",
	"desktop:right-[calc(var(--content-right,0px)+var(--spacing-xl))] desktop:left-[calc(var(--content-left,0px)+var(--spacing-xl))]",
	"desktop:bottom-[max(calc(var(--content-bottom,0px)+var(--spacing-lg)),calc(var(--chat-composer-clear,0px)+var(--spacing-md)),calc(var(--cook-stack-clear,0px)+var(--spacing-md)))]",
)

const CAPSULE = cn(
	"material-chrome pointer-events-auto relative flex w-full max-w-md items-start gap-xs rounded-[18px]",
	"[box-shadow:var(--shadow-bar),var(--shadow-hairline),var(--shadow-top-light)]",
	"transition-[opacity,translate] duration-(--dur-dialog) ease-out",
	"starting:translate-y-(--rise-md) starting:opacity-0",
)

export function ReplyCapsuleView({
	content,
	onOpenChat,
	onRetry,
	onPlan,
	onDismiss,
}: ReplyCapsuleViewProps) {
	const door =
		content.kind === "problem"
			? content.plan
				? "Open Settings"
				: content.retry
					? "Retry"
					: null
			: content.kind === "notice" && !content.openChat
				? null
				: "Open Chat"
	const act = content.kind === "problem" ? (content.plan ? onPlan : onRetry) : onOpenChat
	const body = (
		<>
			<span
				className={cn(
					"text-subtitle",
					content.kind !== "problem" && "line-clamp-2",
					content.kind === "problem" ? "text-error-ink" : "text-label-primary",
				)}
			>
				{content.text}
			</span>
			{door ? (
				<span className="mt-xs inline-flex items-center gap-xs font-semibold text-action-ordinary text-caption">
					{door}
					<Icon name="chevronRight" size="xs" />
				</span>
			) : null}
		</>
	)
	return (
		<div className={PLACE} data-voice-capsule={content.kind}>
			<div className={CAPSULE}>
				{door ? (
					<button
						type="button"
						onClick={act}
						className="flex min-w-0 flex-1 cursor-pointer flex-col items-start rounded-[inherit] px-md py-sm text-left outline-offset-2"
					>
						{body}
					</button>
				) : (
					<p className="flex min-w-0 flex-1 flex-col px-md py-sm">{body}</p>
				)}
				{content.kind === "reply" ? null : (
					<IconButton
						icon="close"
						aria-label="Dismiss"
						register="chrome"
						size="touch"
						className="shrink-0"
						onClick={onDismiss}
					/>
				)}
			</div>
		</div>
	)
}
