// The ways in this Buna offers, one under the other. Hosted: the providers, then the code by email, or the
// password form when asked for. Self-hosted: email and password, and the code where it has email. Once a
// code is sent, only the code is left on the page.
import { useState } from "react"
import { readLastSignInMethod } from "../last-used"
import type { SignInOptions } from "../sign-in-options"
import { EmailCodeSignIn } from "./EmailCodeSignIn"
import type { AtPassword } from "./fields"
import { PasswordSignIn } from "./PasswordSignIn"
import { SocialSignIn } from "./SocialSignIn"
import type { CodeEvents, CodeStep } from "./use-code-form"

const orDivider = (
	<p className="flex items-center gap-md text-footnote text-label-secondary">
		<span aria-hidden className="h-(--hairline) flex-1 bg-divider" />
		<span>or</span>
		<span aria-hidden className="h-(--hairline) flex-1 bg-divider" />
	</p>
)

/** Which ways in have been started on this page (the others wait), and how far the code is. */
export function useStarted() {
	const [social, setSocial] = useState(false)
	const [code, setCode] = useState(false)
	const [password, setPassword] = useState(false)
	const [step, setStep] = useState<CodeStep>("email")
	return { social, code, password, step, setSocial, setCode, setPassword, setStep }
}

export interface WaysInProps {
	options: SignInOptions | null
	selfHost: boolean
	/** Hosted: the password form in place of the code. */
	withPassword: boolean
	unclaimed: boolean
	/** Where a provider brings the person back to. */
	next: string
	switchAccount: boolean
	started: ReturnType<typeof useStarted>
	/** Google One Tap is signing in. */
	oneTap: boolean
	/** A sign-in that came back from a provider is being checked. */
	verifying: boolean
	/** Signed in, and on the way to the next page: nothing here can be started any more. */
	arrived: boolean
	/** What the table hears. */
	hears: Pick<CodeEvents, "onDigits" | "onRefused"> & { onAtPassword(at: AtPassword): void }
}

export function WaysIn({
	options,
	selfHost,
	withPassword,
	unclaimed,
	next,
	switchAccount,
	started,
	oneTap,
	verifying,
	arrived,
	hears,
}: WaysInProps) {
	const [lastUsed] = useState(readLastSignInMethod)
	const choosing = started.step === "email"
	const providers = !selfHost && Boolean(options?.google || options?.apple)
	const codes = options?.emailCode === true && (selfHost || !withPassword)
	const passwords = selfHost || withPassword || !(providers || codes)
	return (
		<div className="flex flex-col gap-lg">
			{providers && choosing ? (
				<SocialSignIn
					next={next}
					google={options?.google}
					apple={options?.apple}
					lastUsed={lastUsed}
					disabled={started.code || started.password || oneTap}
					verifying={verifying || arrived}
					chooseAccount={switchAccount}
					onPendingChange={started.setSocial}
				/>
			) : null}
			{providers && choosing && (passwords || codes) ? orDivider : null}
			{passwords && choosing ? (
				<PasswordSignIn
					busy={started.social || started.code || oneTap || verifying || arrived}
					verifying={verifying}
					selfHost={selfHost}
					unclaimed={unclaimed}
					onPendingChange={started.setPassword}
					onRefused={hears.onRefused}
					onAtPassword={hears.onAtPassword}
				/>
			) : null}
			{passwords && choosing && codes ? orDivider : null}
			{codes ? (
				<EmailCodeSignIn
					disabled={started.social || started.password || oneTap || verifying}
					arrived={arrived}
					lastUsed={!selfHost && lastUsed === "email"}
					onStepChange={started.setStep}
					onPendingChange={started.setCode}
					onDigits={hears.onDigits}
					onRefused={hears.onRefused}
				/>
			) : null}
		</div>
	)
}
