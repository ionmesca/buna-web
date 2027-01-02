// The list's public link, sent from the phone's share sheet or copied. In words over a household's first list, as
// an icon in the header after it.
import { useEffect, useState } from "react"
import { IconButton } from "@/design-system/components/IconButton"
import { showToast } from "@/design-system/components/Toast"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import { useClosedWhenHidden } from "@/design-system/when-hidden"

async function share(url: string) {
	if (typeof navigator.share === "function") {
		try {
			await navigator.share({ title: "Shopping list", url })
			return
		} catch (error) {
			if (error instanceof DOMException && error.name === "AbortError") return
		}
	}
	try {
		await navigator.clipboard.writeText(url)
		showToast({ message: "Link copied" })
	} catch {
		showToast({ message: "Couldn't copy the link" })
	}
}

/** How long a press waits for a link still on its way: about as long as a browser lets a page open
 *  the share sheet after a press. */
const LINK_WAIT_MS = 4000

/** Share. Pressed before the link is known, it shares as soon as it is. */
function useShare(url: string | undefined) {
	const [asked, setAsked] = useState(false)
	useClosedWhenHidden(setAsked)
	useEffect(() => {
		if (!asked) return
		if (url) {
			setAsked(false)
			return void share(url)
		}
		const late = setTimeout(() => {
			setAsked(false)
			showToast({ message: "Couldn't copy the link" })
		}, LINK_WAIT_MS)
		return () => clearTimeout(late)
	}, [asked, url])
	return () => (url ? void share(url) : setAsked(true))
}

export function ShareButton({
	url,
	frame,
}: {
	url: string | undefined
	frame: "desktop" | "mobile"
}) {
	const press = useShare(url)
	return (
		<IconButton
			icon="share"
			aria-label="Share list"
			{...(frame === "desktop"
				? { register: "chrome", size: "desktop" }
				: { register: "round", size: "touch" })}
			onClick={press}
		/>
	)
}

export function ShareTheList({ url }: { url: string | undefined }) {
	const press = useShare(url)
	return (
		<Button onClick={press} className="min-h-12 px-lg desktop:min-h-11">
			<Icon name="share" />
			Share the list
		</Button>
	)
}
