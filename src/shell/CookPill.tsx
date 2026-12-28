// A cook that was put down for a moment (cook-in-hand.ts), on every signed-in page: its pill leads back
// to it, and its timers ring also where no pill is drawn. Loaded once there is one, or while cooking.
import { useNavigate } from "@tanstack/react-router"
import { useCooksInHand } from "@/lib/cook-in-hand"
import { CookInHand } from "./after-paint"
import { useTable } from "./cards"

export function CookPill({ cooking }: { cooking: boolean }) {
	const cooks = useCooksInHand()
	const navigate = useNavigate()
	const { pill } = useTable()
	return (
		<CookInHand
			when={cooking || cooks.length > 0}
			cooks={cooks}
			place={cooking ? null : pill}
			onOpen={(href) => void navigate({ href })}
		/>
	)
}
