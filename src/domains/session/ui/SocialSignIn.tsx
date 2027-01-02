// The hosted providers, Google first (most people have it; it is the fastest way in), then Apple.
// Both controls wait while one provider redirect is starting. The one this browser used last says so.
import { type ReactNode, useEffect, useId, useState } from "react"
import { useRunAction } from "@/actions"
import { Button } from "@/design-system/primitives/button"
import { rememberSignInMethod, type SignInMethod } from "../last-used"
import { FormAlert } from "./fields"

const appleLogo = (
	<svg
		aria-hidden="true"
		focusable="false"
		width="20"
		height="20"
		viewBox="0 0 24 24"
		fill="currentColor"
		data-icon="inline-start"
	>
		<path d="M17.05 12.54c.02 3.01 2.64 4.01 2.67 4.02-.02.07-.42 1.43-1.38 2.83-.83 1.21-1.69 2.42-3.05 2.45-1.33.03-1.76-.79-3.28-.79-1.52 0-1.99.76-3.25.82-1.31.05-2.31-1.31-3.14-2.51-1.7-2.47-3-6.99-1.25-10.04.87-1.51 2.43-2.47 4.12-2.5 1.29-.03 2.5.87 3.28.87.78 0 2.24-1.08 3.78-.92.65.03 2.47.26 3.64 1.97-.1.06-2.17 1.26-2.14 3.8M14.56 5.16c.69-.84 1.15-2 1.02-3.16-.99.04-2.18.66-2.89 1.5-.63.73-1.19 1.91-1.04 3.04 1.1.09 2.22-.56 2.91-1.38" />
	</svg>
)

const googleLogo = (
	<svg
		aria-hidden="true"
		focusable="false"
		width="20"
		height="20"
		viewBox="0 0 24 24"
		data-icon="inline-start"
	>
		<path
			className="fill-sign-in-google-blue"
			d="M22.56 12.25c0-.73-.06-1.42-.19-2.09H12v3.96h5.92a5.07 5.07 0 0 1-2.2 3.33v2.77h3.56c2.08-1.92 3.28-4.74 3.28-7.97"
		/>
		<path
			className="fill-sign-in-google-green"
			d="M12 23c2.97 0 5.46-.98 7.28-2.78l-3.56-2.77c-.98.66-2.23 1.06-3.72 1.06-2.86 0-5.29-1.93-6.16-4.53H2.19v2.84A11 11 0 0 0 12 23"
		/>
		<path
			className="fill-sign-in-google-yellow"
			d="M5.84 13.98a6.6 6.6 0 0 1 0-3.96V7.18H2.19a11 11 0 0 0 0 9.64z"
		/>
		<path
			className="fill-sign-in-google-red"
			d="M12 5.49c1.62 0 3.06.56 4.21 1.64l3.15-3.15A10.54 10.54 0 0 0 12 1a11 11 0 0 0-9.81 6.18l3.65 2.84c.87-2.6 3.3-4.53 6.16-4.53"
		/>
	</svg>
)

type Provider = "apple" | "google"

/** "Last used", on the edge of the way in this browser used last, so that every way in keeps its words in
 *  the middle. Hidden from its name, which stays its action. */
export const lastUsedBadge = (
	<span
		aria-hidden
		className="absolute -top-2.5 right-lg rounded-capsule bg-muted px-sm py-0.5 text-caption text-label-secondary ring-[3px] ring-background"
	>
		Last used
	</span>
)

/** What the badge says, for a screen reader: the button's description (outside it, not its name). */
export function LastUsedHint({ id }: { id: string }) {
	return (
		<span id={id} className="sr-only">
			You signed in this way last time.
		</span>
	)
}

function ProviderButton({
	provider,
	logo,
	busy,
	chosen,
	verifying,
	disabled,
	lastUsed,
	onStart,
}: {
	provider: Provider
	logo: ReactNode
	busy: boolean
	chosen: boolean
	verifying: boolean
	disabled: boolean
	lastUsed: boolean
	onStart(): void
}) {
	const hint = useId()
	const name = provider === "apple" ? "Apple" : "Google"
	return (
		<>
			<Button
				type="button"
				variant={provider}
				className="w-full gap-sm"
				disabled={disabled || busy}
				aria-busy={verifying || (busy && chosen) ? true : undefined}
				aria-describedby={lastUsed ? hint : undefined}
				onClick={onStart}
			>
				{logo}
				{busy && chosen ? `Continuing with ${name}…` : `Continue with ${name}`}
				{lastUsed ? lastUsedBadge : null}
			</Button>
			{lastUsed ? <LastUsedHint id={hint} /> : null}
		</>
	)
}

export function SocialSignIn({
	next,
	google = true,
	apple = true,
	lastUsed = null,
	disabled = false,
	verifying = false,
	chooseAccount = false,
	onPendingChange,
}: {
	next: string
	google?: boolean
	apple?: boolean
	lastUsed?: SignInMethod | null
	disabled?: boolean
	verifying?: boolean
	/** The person just left an account: Google asks which one. */
	chooseAccount?: boolean
	onPendingChange?(pending: boolean): void
}) {
	const { run, pending } = useRunAction("sign_in_social")
	const [redirecting, setRedirecting] = useState(false)
	const busy = pending || redirecting || verifying
	useEffect(() => {
		onPendingChange?.(busy)
	}, [busy, onPendingChange])
	// Back from the provider without signing in, the browser may show this page as it was left.
	useEffect(() => {
		const restored = (event: PageTransitionEvent) => {
			if (event.persisted) setRedirecting(false)
		}
		window.addEventListener("pageshow", restored)
		return () => window.removeEventListener("pageshow", restored)
	}, [])
	const [provider, setProvider] = useState<Provider | null>(null)
	const [alert, setAlert] = useState<string | null>(null)
	const start = async (chosen: Provider) => {
		if (busy || disabled) return
		setProvider(chosen)
		setAlert(null)
		const result = await run(
			{ provider: chosen, next, ...(chooseAccount ? { chooseAccount } : {}) },
			{ failureShown: "inline" },
		)
		if (!result.ok) return setAlert(result.message)
		rememberSignInMethod(chosen)
		setRedirecting(true)
	}
	const shared = { busy, verifying, disabled }
	return (
		<div className="flex flex-col gap-sm">
			{alert ? <FormAlert>{alert}</FormAlert> : null}
			{google ? (
				<ProviderButton
					{...shared}
					provider="google"
					logo={googleLogo}
					chosen={provider === "google"}
					lastUsed={lastUsed === "google"}
					onStart={() => void start("google")}
				/>
			) : null}
			{apple ? (
				<ProviderButton
					{...shared}
					provider="apple"
					logo={appleLogo}
					chosen={provider === "apple"}
					lastUsed={lastUsed === "apple"}
					onStart={() => void start("apple")}
				/>
			) : null}
		</div>
	)
}
