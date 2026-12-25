// Google One Tap: the small "Continue as …" prompt for someone already signed in to Google in this
// browser. Loaded only when the deployment offers it (a client id), only while `enabled`, and after
// the page is up, so it costs nobody else anything. FedCM where the browser has it, which keeps it
// working without third-party cookies. With `autoSelect`, Google signs a returning person straight
// back in, behind its own cancellable notice. `onCredential` gets Google's ID token, for the auth seam.
import { useEffect, useRef } from "react"

type GoogleIdentity = {
	accounts: {
		id: {
			initialize(options: Record<string, unknown>): void
			prompt(): void
			cancel(): void
		}
	}
}

declare global {
	interface Window {
		google?: GoogleIdentity
	}
}

const GSI_SRC = "https://accounts.google.com/gsi/client"

function loadGsi(): Promise<GoogleIdentity> {
	if (window.google?.accounts?.id) return Promise.resolve(window.google)
	return new Promise((resolve, reject) => {
		const existing = document.querySelector<HTMLScriptElement>(`script[src="${GSI_SRC}"]`)
		const script = existing ?? document.createElement("script")
		script.addEventListener("load", () =>
			window.google ? resolve(window.google) : reject(new Error("gsi")),
		)
		script.addEventListener("error", () => reject(new Error("gsi")))
		if (!existing) {
			script.src = GSI_SRC
			script.async = true
			document.head.append(script)
		}
	})
}

export function useGoogleOneTap({
	clientId,
	enabled,
	autoSelect,
	onCredential,
}: {
	clientId: string | null | undefined
	enabled: boolean
	autoSelect: boolean
	onCredential(idToken: string): void
}) {
	const callback = useRef(onCredential)
	callback.current = onCredential
	useEffect(() => {
		if (!clientId || !enabled) return
		let cancelled = false
		let google: GoogleIdentity | undefined
		void loadGsi()
			.then((gsi) => {
				if (cancelled) return
				google = gsi
				gsi.accounts.id.initialize({
					client_id: clientId,
					callback: ({ credential }: { credential?: string }) => {
						if (credential) callback.current(credential)
					},
					auto_select: autoSelect,
					cancel_on_tap_outside: true,
					context: "signin",
					itp_support: true,
					use_fedcm_for_prompt: true,
				})
				gsi.accounts.id.prompt()
			})
			.catch(() => {})
		return () => {
			cancelled = true
			google?.accounts.id.cancel()
		}
	}, [clientId, enabled, autoSelect])
}
