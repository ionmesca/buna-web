// The sidebar +, apart from what it opens (PlusSheet.tsx): this button is there at first paint.
import type { ComponentProps } from "react"
import { cn } from "@/design-system/cn"
import { IconButton } from "@/design-system/components/IconButton"
import { useShellPreferences } from "./preferences"
import { useShellSlots } from "./slots-context"
import { HOLDABLE, type PlusPress } from "./usePlusPress"

/** The sidebar +: the chrome's icon button, or Voice's face while a call is live. Open shows as
 *  the chrome's selected wash; the + glyph stays (its Fill art is a square). */
export function DesktopTrigger({
	live,
	label,
	className,
	...props
}: ComponentProps<"button"> & { live: boolean; label: string }) {
	const { VoiceFace } = useShellSlots()
	const { singleKeys } = useShellPreferences()
	if (live && VoiceFace)
		return (
			<button
				type="button"
				{...props}
				aria-label={label}
				className={cn(
					"grid size-(--icon-button) shrink-0 cursor-pointer place-items-center rounded-full",
					HOLDABLE,
					className,
				)}
			>
				<VoiceFace size={30} />
			</button>
		)
	return (
		<IconButton
			{...props}
			icon="add"
			aria-label={label}
			register="chrome"
			size="desktop"
			shortcut={singleKeys ? "c" : undefined}
			className={cn(
				HOLDABLE,
				"data-open:text-label-primary data-open:before:bg-chrome-selected-wash",
				className,
			)}
		/>
	)
}

/** The sidebar + before its popover has loaded: the same button and the same press, so a tap or a
 *  hold works at once (a tap opens the + sheet, which loads the popover). */
export function PlusDesktopPlaceholder({ press }: { press: PlusPress }) {
	return (
		<DesktopTrigger
			{...press.handlers}
			onClick={(event) => press.click(event)}
			aria-haspopup="dialog"
			aria-expanded={false}
			live={press.live}
			label={press.label}
		/>
	)
}
