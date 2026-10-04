// Copying text the person will paste elsewhere (an invite link, an address, a command, a prompt),
// with the one acknowledgement native gives ("Copied") and a way out when the clipboard refuses.
import { cn } from "@/design-system/cn"
import { showToast } from "@/design-system/components/Toast"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"

/** Copies `text` and says so; a refused clipboard says how to copy by hand. */
export async function copyText(text: string, done = "Copied"): Promise<boolean> {
	try {
		await navigator.clipboard.writeText(text)
		showToast({ message: done })
		return true
	} catch {
		showToast({ message: "Couldn't copy. Select the text and copy it yourself." })
		return false
	}
}

/** Monospace text with a Copy button: an address, a command, a prompt. Never a secret on screen. */
/** Keeps each placeholder ("<your key>") on one line: a command that breaks inside one reads as
 *  two words. Only the display; the copied text is the command as given. */
function KeepPlaceholders({ text }: { text: string }) {
	let at = 0
	return text.split(/(<[^<>]+>)/).map((part) => {
		const key = `${at}`
		at += part.length
		return /^<[^<>]+>$/.test(part) ? (
			<span key={key} className="whitespace-nowrap">
				{part}
			</span>
		) : (
			part
		)
	})
}

export function CopyField({
	text,
	label,
	multiline = false,
	scrolls = false,
}: {
	text: string
	/** Names the Copy button for assistive tech ("Copy the address"). */
	label: string
	multiline?: boolean
	/** A long text scrolls inside a short box; the Copy button stays put above it. */
	scrolls?: boolean
}) {
	return (
		<div
			className={cn(
				"flex gap-sm rounded-row bg-muted py-xs pr-xs pl-md",
				multiline ? "flex-col-reverse items-stretch pb-md" : "items-start",
			)}
		>
			<code
				className={cn(
					"min-w-0 flex-1 font-mono text-subtitle text-label-primary",
					multiline ? "whitespace-pre-wrap break-words pr-sm" : "py-sm [overflow-wrap:anywhere]",
					scrolls && "max-h-44 overflow-y-auto rounded-row outline-offset-2",
				)}
				// A scrolling box takes focus so a keyboard can scroll it.
				tabIndex={scrolls ? 0 : undefined}
			>
				<KeepPlaceholders text={text} />
			</code>
			<Button
				variant="quiet"
				size="sm"
				aria-label={label}
				className={multiline ? "self-end" : undefined}
				onClick={() => void copyText(text)}
			>
				<Icon name="copy" />
				Copy
			</Button>
		</div>
	)
}
