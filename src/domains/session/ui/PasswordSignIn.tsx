// Email and password (native SignInView's form). A self-hosted Buna's way in; on hosted Buna it opens
// only from /sign-in?password=1, for the few accounts that have one (the App Review account).
// Self-hosted Bunas have no password reset, so the foot says who to ask; an install nobody has
// claimed yet says so above the form.
import { type FormEvent, useEffect, useRef, useState } from "react"
import { useRunAction } from "@/actions"
import { type AtPassword, BusyButton, Field, FormAlert, focusSoon, PasswordField } from "./fields"

/** These forms show a failure in place, so the runner does not toast it too (POL F5). */
const INLINE = { failureShown: "inline" } as const

type Errors = { email?: string; password?: string }

function check(email: string, password: string): Errors {
	const errors: Errors = {}
	if (!email.trim()) errors.email = "Enter your email address."
	if (!password) errors.password = "Enter your password."
	return errors
}

/** The form's state: fields, their errors, the refusal, and a submit that runs sign_in. */
function useSignInForm(disabled: boolean, onRefused?: () => void) {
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
		if (found.email || found.password) {
			onRefused?.()
			return focusSoon(form)
		}
		const result = await run({ email, password }, INLINE)
		if (result.ok) return
		setAlert(result.message)
		setPassword("")
		onRefused?.()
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

export function PasswordSignIn({
	busy = false,
	verifying = false,
	selfHost = false,
	unclaimed = false,
	onPendingChange,
	onRefused,
	onAtPassword,
}: {
	/** Another way in is starting; this form waits. */
	busy?: boolean
	verifying?: boolean
	selfHost?: boolean
	unclaimed?: boolean
	onPendingChange?(pending: boolean): void
	onRefused?(): void
	onAtPassword?(at: AtPassword): void
}) {
	const { form, email, password, editEmail, editPassword, errors, alert, pending, submit } =
		useSignInForm(busy || verifying, onRefused)
	useEffect(() => onPendingChange?.(pending), [pending, onPendingChange])
	return (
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
				onAtPassword={onAtPassword}
			/>
			<BusyButton
				type="submit"
				busy={pending || busy || verifying}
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
	)
}
