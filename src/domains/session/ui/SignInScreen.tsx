// Sign in (native SignInView's gate): the brand chip, "Buna", "Your kitchen, planned.", then the ways
// in this Buna offers (signInOptions:get). Hosted: Google, Apple, then a code by email, with the
// password form one quiet tap away for the accounts that have one. Self-hosted: email and password.
// The way this browser used last says "Last used", and Google One Tap offers itself where it can,
// signing a returning Google user straight back in unless they signed out here. A
// signed-in person is sent on to `next` (sanitised: only a path on this app). Design notes:
// docs/decisions/2026-11-23-s1-web-sign-in.md.
import { type ReactNode, useCallback, useEffect, useState } from "react"
import { useRunAction } from "@/actions"
import { AUTH_COPY, useSession } from "@/backend"
import { Button } from "@/design-system/primitives/button"
import { useInstance, useLinkedAuth } from "../data"
import { readLastSignInMethod, rememberSignInMethod, returningWithGoogle } from "../last-used"
import { safeNext } from "../rules"
import { type SignInOptions, useSignInOptions } from "../sign-in-options"
import { AuthPage } from "./AuthPage"
import { type CodeStep, EmailCodeSignIn } from "./EmailCodeSignIn"
import { FormAlert } from "./fields"
import { PasswordSignIn } from "./PasswordSignIn"
import { SocialSignIn } from "./SocialSignIn"
import { useGoogleOneTap } from "./useGoogleOneTap"

export interface SignInScreenProps {
	/** Where to go once signed in (any value; only a path on this app is followed). */
	next?: string
	authError?: boolean
	go(to: string): void
}

const orDivider = (
	<p className="flex items-center gap-md text-footnote text-label-secondary">
		<span aria-hidden className="h-(--hairline) flex-1 bg-divider" />
		<span>or</span>
		<span aria-hidden className="h-(--hairline) flex-1 bg-divider" />
	</p>
)

/** One Tap's sign-in, with its refusal shown on the page (Google's prompt has closed by then). */
function useOneTap(options: SignInOptions | null, enabled: boolean) {
	const { run, pending } = useRunAction("sign_in_google_one_tap")
	const [alert, setAlert] = useState<string | null>(null)
	const onCredential = useCallback(
		async (idToken: string) => {
			setAlert(null)
			const result = await run({ idToken }, { failureShown: "inline" })
			if (result.ok) rememberSignInMethod("google")
			else setAlert(result.message)
		},
		[run],
	)
	const [autoSelect] = useState(returningWithGoogle)
	useGoogleOneTap({ clientId: options?.googleOneTapClientId, enabled, autoSelect, onCredential })
	return { pending, alert }
}

/** Hosted: the providers, then the code by email, with the password form one quiet tap away. */
function HostedWays({
	options,
	next,
	busy,
	oneTapPending,
	verifying,
	password,
	onSocialPending,
	onCodePending,
	onCodeStep,
}: {
	options: SignInOptions | null
	next: string
	busy: { social: boolean; code: boolean; any: boolean }
	oneTapPending: boolean
	verifying: boolean
	password: ReactNode
	onSocialPending(pending: boolean): void
	onCodePending(pending: boolean): void
	onCodeStep(step: CodeStep): void
}) {
	const [lastUsed] = useState(readLastSignInMethod)
	const [withPassword, setWithPassword] = useState(false)
	const [step, setStep] = useState<CodeStep>("email")
	const providers = Boolean(options?.google || options?.apple)
	const codes = options?.emailCode === true
	const choosing = step === "email"
	const stepTo = useCallback(
		(to: CodeStep) => {
			setStep(to)
			onCodeStep(to)
		},
		[onCodeStep],
	)
	const toggleLabel = withPassword
		? codes
			? "Email me a code instead"
			: "Hide password sign-in"
		: "Sign in with a password"
	return (
		<div className="flex flex-col gap-lg">
			{providers && choosing ? (
				<SocialSignIn
					next={next}
					google={options?.google}
					apple={options?.apple}
					lastUsed={lastUsed}
					disabled={busy.code || oneTapPending}
					verifying={verifying}
					onPendingChange={onSocialPending}
				/>
			) : null}
			{providers && choosing && (codes || withPassword) ? orDivider : null}
			{withPassword ? (
				password
			) : codes ? (
				<EmailCodeSignIn
					disabled={busy.social || oneTapPending || verifying}
					lastUsed={lastUsed === "email"}
					onStepChange={stepTo}
					onPendingChange={onCodePending}
				/>
			) : null}
			{choosing ? (
				<Button
					type="button"
					variant="quiet"
					size="sm"
					className="self-center"
					disabled={busy.any}
					onClick={() => setWithPassword((shown) => !shown)}
				>
					{toggleLabel}
				</Button>
			) : null}
		</div>
	)
}

export function SignInScreen({ next, authError, go }: SignInScreenProps) {
	useLinkedAuth()
	const session = useSession()
	const instance = useInstance()
	const options = useSignInOptions(instance)
	const target = safeNext(next)
	const [socialPending, setSocialPending] = useState(false)
	const [codePending, setCodePending] = useState(false)
	const [codeStep, setCodeStep] = useState<CodeStep>("email")
	const verifying = session.status === "loading" && session.socialReturn === "verifying"
	const unfinished = session.status === "signedOut" && session.socialReturn === "failed"
	const startedElsewhere = socialPending || codePending || verifying
	const oneTap = useOneTap(
		options,
		session.status === "signedOut" && !startedElsewhere && codeStep === "email",
	)
	const busy = startedElsewhere || oneTap.pending
	useEffect(() => {
		if (session.status === "signedIn") go(target)
	}, [session.status, go, target])

	const selfHost = instance.status === "ready" && instance.data.edition === "self_host"
	const unclaimed = selfHost && instance.status === "ready" && !instance.data.claimed
	const codes = options?.emailCode === true
	const passwordOnly = selfHost || (options !== null && !options.google && !options.apple && !codes)
	const alert = unfinished ? AUTH_COPY.unfinished : authError ? AUTH_COPY.generic : oneTap.alert
	const password = (
		<PasswordSignIn busy={busy} verifying={verifying} selfHost={selfHost} unclaimed={unclaimed} />
	)
	return (
		<AuthPage title="Buna" lede="Your kitchen, planned." drawMark>
			{alert ? (
				<div className="mb-lg">
					<FormAlert>{alert}</FormAlert>
				</div>
			) : null}
			{options === null && !selfHost ? (
				<div role="status" className="min-h-48">
					<span className="sr-only">Loading ways to sign in</span>
				</div>
			) : passwordOnly ? (
				<div className="flex flex-col gap-lg">
					{password}
					{codes ? orDivider : null}
					{codes ? <EmailCodeSignIn disabled={busy} onPendingChange={setCodePending} /> : null}
				</div>
			) : (
				<HostedWays
					options={options}
					next={target}
					busy={{ social: socialPending, code: codePending, any: busy }}
					oneTapPending={oneTap.pending}
					verifying={verifying}
					password={password}
					onSocialPending={setSocialPending}
					onCodePending={setCodePending}
					onCodeStep={setCodeStep}
				/>
			)}
		</AuthPage>
	)
}
