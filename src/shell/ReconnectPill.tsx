// "Reconnecting…" (native ReconnectingBanner): a small glass pill at the top while the backend
// connection is down past the grace window. Content stays on screen underneath; nothing is cleared.
import { useConnection } from "@/backend"

export function ReconnectPill() {
	const connection = useConnection()
	if (connection !== "reconnecting") return null
	return (
		<div className="pointer-events-none fixed inset-x-0 top-[max(var(--spacing-sm),env(safe-area-inset-top))] z-40 flex justify-center">
			<p
				role="status"
				className="material-chrome rounded-capsule px-md py-xs text-footnote text-label-secondary [box-shadow:var(--shadow-detached),var(--shadow-hairline)]"
			>
				Reconnecting…
			</p>
		</div>
	)
}
