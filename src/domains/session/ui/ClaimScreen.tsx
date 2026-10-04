// Claim your Buna (web prototype claimPage): the owner's one-time sign-up on a fresh self-hosted
// install. Name, email and password, "Claim this Buna", then the new owner is signed in and taken to
// onboarding. An install that is already claimed shows that instead of the form; one claimed while
// this page was open (by another tab, or by the claim that beat this one) says it was just claimed.
import { useRef, useState } from "react"
import { useSession } from "@/backend"
import { Icon } from "@/design-system/icons/Icon"
import { useInstance, useLinkedAuth } from "../data"
import { ONBOARDING_ENTRY, SIGN_IN_PATH } from "../rules"
import { AuthLoadFailed, AuthNotice, AuthPage } from "./AuthPage"
import { AppAnchor } from "./fields"
import { Splash } from "./Splash"
import { SignUpForm } from "./sign-up-form"

export interface ClaimScreenProps {
	/** The claim token from the link (`/claim?token=`). */
	token?: string
	go(to: string): void
}

const TITLE = "Claim your Buna"
const LEDE =
	"This Buna is new. Whoever claims it becomes the owner: you add the keys and invite your household."
const signInAfter = `${SIGN_IN_PATH}?next=${encodeURIComponent(ONBOARDING_ENTRY)}`
const FOOT = (
	<p className="flex gap-sm text-pretty text-footnote text-label-secondary">
		<Icon name="privacy" className="mt-0.5" />
		<span>
			This link works once and expires 24 hours after it was made. Public sign-up stays off;
			everyone else joins by invite.
		</span>
	</p>
)

export function ClaimScreen({ token, go }: ClaimScreenProps) {
	useLinkedAuth()
	const instance = useInstance()
	const session = useSession()
	const sawUnclaimed = useRef(false)
	// While this form's claim is in flight or has landed, the form stays (its success navigates on,
	// even if the live status flips first). A refused or unsent form gives way to the claimed page.
	const [phase, setPhase] = useState<"idle" | "sending" | "refused" | "done">("idle")
	const ours = phase === "sending" || phase === "done"

	if (instance.status === "loading") return <Splash />
	if (instance.status === "error")
		return <AuthLoadFailed title={TITLE} message={instance.error.message} retry={instance.retry} />

	const { claimed, isInstanceOwner, edition } = instance.data
	if (!claimed) sawUnclaimed.current = true
	const signIn = { label: "Sign in", run: () => go(SIGN_IN_PATH) }
	if (edition === "cloud")
		return (
			<AuthNotice
				title="Nothing to claim here"
				lede="This Buna doesn't use claim links. Sign in instead."
				action={signIn}
			/>
		)
	if (claimed && !ours)
		return isInstanceOwner && session.status === "signedIn" ? (
			<AuthNotice
				title="This Buna is yours"
				lede="You claimed it already."
				action={{ label: "Open Buna", run: () => go("/") }}
			/>
		) : (
			<AuthNotice
				title={sawUnclaimed.current ? "This Buna was just claimed" : "This Buna is already claimed"}
				lede="If it's yours, sign in. Everyone else joins by invite."
				action={signIn}
			/>
		)
	if (!token?.trim() && phase === "idle")
		return (
			<AuthNotice
				title={TITLE}
				lede="Open the claim link made for this Buna. The code at its end is what lets you claim it."
			/>
		)

	return (
		<AuthPage title={TITLE} lede={LEDE} drawMark>
			<SignUpForm
				kind="claim"
				action="claim_owner"
				extra={{ token: token ?? "" }}
				onAttempt={() => setPhase("sending")}
				onSettled={(ok) => setPhase(ok ? "done" : "refused")}
				submitLabel="Claim this Buna"
				pendingLabel="Claiming…"
				onDone={(result) => {
					const signedIn =
						typeof result.data === "object" && result.data !== null && "signedIn" in result.data
							? result.data.signedIn === true
							: false
					go(signedIn ? ONBOARDING_ENTRY : signInAfter)
				}}
				signInLink={
					<AppAnchor to={SIGN_IN_PATH} go={go} className="self-start">
						Sign in
					</AppAnchor>
				}
			>
				{FOOT}
			</SignUpForm>
		</AuthPage>
	)
}
