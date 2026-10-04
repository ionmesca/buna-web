// Claim your Buna (web prototype claimPage): the owner's one-time sign-up on a fresh self-hosted
// install. Name, email and password, "Claim this Buna", then the new owner is signed in and taken to
// onboarding. An install that is already claimed shows that instead of the form; one claimed while
// this page was open says it was just claimed, the same words a refused claim gets.
import { useRef, useState } from "react"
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

export function ClaimScreen({ token, go }: ClaimScreenProps) {
	useLinkedAuth()
	const instance = useInstance()
	const sawUnclaimed = useRef(false)
	// Once this form has sent a claim, it stays: its own answer (success or "just claimed") lands in
	// the form, not under a page that switched because the live status moved first.
	const [attempted, setAttempted] = useState(false)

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
	if (claimed && !attempted)
		return isInstanceOwner ? (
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
	if (!token?.trim() && !attempted)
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
				onAttempt={() => setAttempted(true)}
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
				<p className="flex gap-sm text-pretty text-footnote text-label-secondary">
					<Icon name="privacy" className="mt-0.5" />
					<span>
						This link works once and expires 24 hours after it was made. Public sign-up stays off;
						everyone else joins by invite.
					</span>
				</p>
			</SignUpForm>
		</AuthPage>
	)
}
