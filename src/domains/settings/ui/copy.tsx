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
export function CopyField({
	text,
	label,
	multiline = false,
}: {
	text: string
	/** Names the Copy button for assistive tech ("Copy the address"). */
	label: string
	multiline?: boolean
}) {
	return (
		<div className="flex items-start gap-sm rounded-row bg-muted py-xs pr-xs pl-md">
			<code
				className={cn(
					"min-w-0 flex-1 py-sm font-mono text-subtitle text-label-primary",
					multiline ? "whitespace-pre-wrap break-words" : "truncate",
				)}
			>
				{text}
			</code>
			<Button variant="quiet" size="sm" aria-label={label} onClick={() => void copyText(text)}>
				<Icon name="copy" />
				Copy
			</Button>
		</div>
	)
}
