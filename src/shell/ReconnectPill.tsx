// "Reconnecting…" (native ReconnectingBanner): a quiet pill that drops in at the top while the
// backend connection is down past the grace window, and lifts away when it is back. Content stays on
// screen underneath; nothing is cleared. On a phone it never covers the title (shell.css,
// --status-top). Never error chrome: three dots brighten in turn.
import "./shell.css"
import { useRef } from "react"
import { useConnection } from "@/backend"
import { useArrival } from "./use-arrival"

function WaitDots() {
	return (
		<span aria-hidden="true" className="flex gap-[5px]">
			{[0, 1, 2].map((dot) => (
				<span
					key={dot}
					className="shell-wait-dot size-[5px] rounded-full bg-action-quiet"
					style={{ animationDelay: `${dot * 420}ms` }}
				/>
			))}
		</span>
	)
}

export function ReconnectPill() {
	const pill = useRef<HTMLParagraphElement>(null)
	const { drawn, away } = useArrival(pill, useConnection() === "reconnecting")
	if (!drawn) return null
	return (
		<div className="pointer-events-none fixed top-(--status-top,calc(env(safe-area-inset-top)+var(--spacing-md))) right-(--content-right,0px) left-(--content-left,0px) z-40 flex justify-center desktop:top-1.5">
			<p
				ref={pill}
				role="status"
				data-reconnecting
				data-away={away || undefined}
				className="flex items-center gap-sm rounded-capsule bg-muted px-md py-sm text-subtitle text-label-primary shadow-hairline transition-[opacity,translate] duration-(--dur-snappy-morph) ease-snappy data-away:-translate-y-[calc(100%+var(--spacing-sm))] data-away:opacity-0 motion-reduce:data-away:translate-y-0"
			>
				<WaitDots />
				Reconnecting…
			</p>
		</div>
	)
}
