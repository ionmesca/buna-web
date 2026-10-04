// What the app shows while it works out who is here: nothing for a short grace (most answers land
// sooner), then the B mark drawing itself on the page background. Reduced motion shows it still.
import { useEffect, useState } from "react"
import { BeetMarkTile } from "@/design-system/components/BeetMark"

const GRACE_MS = 150

export function Splash({ label = "Loading" }: { label?: string }) {
	const [shown, setShown] = useState(false)
	useEffect(() => {
		const timer = setTimeout(() => setShown(true), GRACE_MS)
		return () => clearTimeout(timer)
	}, [])
	return (
		<main
			aria-busy="true"
			aria-label={label}
			className="flex min-h-dvh items-center justify-center bg-background"
		>
			{shown ? <BeetMarkTile side={64} tone="brand" draw /> : null}
		</main>
	)
}
