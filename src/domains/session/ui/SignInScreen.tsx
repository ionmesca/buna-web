// Sign in (native SignInView's gate, email and password on the web): the brand chip, "Buna", "Your
// kitchen, planned.", then Email, Password and one "Sign in". A signed-in person is sent on to `next`
// (sanitised: only a path on this app). Self-hosted Bunas have no password reset, so the foot says
// who to ask; an install nobody has claimed yet says so above the form.
import { type FormEvent, useEffect, useRef, useState } from "react"
import { useRunAction } from "@/actions"
import { AUTH_COPY, useSession } from "@/backend"
import { useInstance, useLinkedAuth } from "../data"
import { safeNext } from "../rules"
import { AuthPage } from "./AuthPage"
import { BusyButton, Field, FormAlert, focusSoon, PasswordField } from "./fields"
import { SocialSignIn } from "./SocialSignIn"

/** These forms show a failure in place, so the runner does not toast it too (POL F5). */
const INLINE = { failureShown: "inline" } as const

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

type Errors = { email?: string; password?: string }

function check(email: string, password: string): Errors {
	const errors: Errors = {}
	if (!email.trim()) errors.email = "Enter your email address."
	if (!password) errors.password = "Enter your password."
	return errors
}

/** The form's state: fields, their errors, the refusal, and a submit that runs sign_in. */
function useSignInForm(disabled: boolean) {
	const { run, pending } = useRunAction("sign_in")
	const [email, setEmail] = useState("")
	const [password, setPassword] = useState("")
	const [errors, setErrors] = useState<Errors>({})
	const [alert, setAlert] = useState<string | null>(null)
	const form = useRef<HTMLFormElement>(null)

	const submit = async (event: FormEvent) => {
		event.preventDefault()
		if (pending || disabled) return
		const found = check(email, password)
		setErrors(found)
		setAlert(null)
		if (found.email || found.password) return focusSoon(form)
		const result = await run({ email, password }, INLINE)
		if (result.ok) return
		setAlert(result.message)
		setPassword("")
		focusSoon(form, "input[name=password]")
	}
	const editEmail = (event: { target: { value: string } }) => {
		setEmail(event.target.value)
		setErrors((current) => ({ ...current, email: undefined }))
	}
	const editPassword = (event: { target: { value: string } }) => {
		setPassword(event.target.value)
		setErrors((current) => ({ ...current, password: undefined }))
	}
	return { form, email, password, editEmail, editPassword, errors, alert, pending, submit }
}

export function SignInScreen({ next, authError, go }: SignInScreenProps) {
	useLinkedAuth()
	const session = useSession()
	const instance = useInstance()
	const target = safeNext(next)
	const [socialPending, setSocialPending] = useState(false)
	const verifying = session.status === "loading" && session.socialReturn === "verifying"
	const unfinished = session.status === "signedOut" && session.socialReturn === "failed"
	const { form, email, password, editEmail, editPassword, errors, alert, pending, submit } =
		useSignInForm(socialPending || verifying)
	useEffect(() => {
		if (session.status === "signedIn") go(target)
	}, [session.status, go, target])

	const selfHost = instance.status === "ready" && instance.data.edition === "self_host"
	const hosted = instance.status === "ready" && instance.data.edition === "cloud"
	const unclaimed = selfHost && instance.status === "ready" && !instance.data.claimed
	return (
		<AuthPage title="Buna" lede="Your kitchen, planned." drawMark>
			{unfinished || authError ? (
				<div className="mb-lg">
					<FormAlert>{unfinished ? AUTH_COPY.unfinished : AUTH_COPY.generic}</FormAlert>
				</div>
			) : null}
			{hosted ? (
				<div className="mb-lg flex flex-col gap-lg">
					<SocialSignIn
						next={target}
						disabled={pending}
						verifying={verifying}
						onPendingChange={setSocialPending}
					/>
					{orDivider}
				</div>
			) : null}
			<form ref={form} noValidate onSubmit={submit} className="flex flex-col gap-lg">
				{unclaimed ? (
					<p className="rounded-row bg-muted px-md py-sm text-pretty text-subtitle text-label-secondary">
						Nobody has claimed this Buna yet. Its owner claims it with the link made for them.
					</p>
				) : null}
				{alert ? <FormAlert>{alert}</FormAlert> : null}
				<Field
					label="Email"
					name="email"
					disabled={verifying}
					type="email"
					inputMode="email"
					autoComplete="username"
					autoCapitalize="none"
					spellCheck={false}
					value={email}
					onChange={editEmail}
					error={errors.email}
				/>
				<PasswordField
					label="Password"
					name="password"
					disabled={verifying}
					autoComplete="current-password"
					value={password}
					onChange={editPassword}
					error={errors.password}
				/>
				<BusyButton
					type="submit"
					busy={pending || socialPending || verifying}
					label="Sign in"
					busyLabel="Signing in…"
					className="mt-xs"
				/>
				{selfHost ? (
					<p className="text-center text-pretty text-footnote text-label-secondary">
						Forgot your password? Ask whoever runs this Buna.
					</p>
				) : null}
			</form>
		</AuthPage>
	)
}
