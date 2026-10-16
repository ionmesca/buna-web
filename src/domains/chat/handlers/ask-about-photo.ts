// ask_about_photo: Chat's photo door from anywhere (native ShoppingView "Check receipt" and the
// Chat +'s "Ask about a photo"). It opens Ask where the person is (Chat itself when they are on it)
// and arms the composer's photo strip, which opens the browser's picker while the press still
// counts and offers "Choose a photo" otherwise. Nothing is sent: the person asks in their own words.
import type { ActionHandler } from "@/actions"
import { sharedPhotoTray } from "../photo-tray"

const handler: ActionHandler<Record<string, never>> = {
	async run(ctx) {
		sharedPhotoTray().arm(true)
		const url = new URL(window.location.href)
		const summary = "Choose a photo to ask about"
		if (url.pathname.startsWith("/chat") || url.searchParams.get("ask") === "1")
			return { ok: true, summary }
		url.searchParams.set("ask", "1")
		ctx.navigate(`${url.pathname}${url.search}${url.hash}`)
		return { ok: true, summary }
	},
}

export default handler
