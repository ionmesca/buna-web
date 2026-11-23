// Sign in with a code by email (Better Auth email OTP): an email, then the six digits from the mail.
// The code signs in as soon as the sixth digit lands. A new code can be asked for after 30 seconds;
// the backend's own limits answer anything faster. The answer never says whether an account exists.
import { type FormEvent, useEffect, useId, useRef, useState } from "react"
import { useRunAction } from "@/actions"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import { rememberSignInMethod } from "../last-used"
import { BusyButton, Field, FormAlert, focusSoon } from "./fields"
import { LastUsedHint, lastUsedBadge } from "./SocialSignIn"

const INLINE = { failureShown: "inline" } as const
export const RESEND_AFTER_MS = 30_000

export type CodeStep = "email" | "code"

function emailError(email: string): string | undefined {
	if (!email.trim()) return "Enter your email address."
	if (!/^[^\s@]+@[^\s@]+$/.test(email.trim())) return "Enter a valid email address."
	return undefined
}

/** True once `since` is RESEND_AFTER_MS old; false again for a newer `since`. */
function useWaited(since: number | null): boolean {
	const [waited, setWaited] = useState(false)
	useEffect(() => {
		setWaited(false)
		if (since === null) return
		const timer = setTimeout(() => setWaited(true), since + RESEND_AFTER_MS - Date.now())
		return () => clearTimeout(timer)
	}, [since])
	return waited
}

/** The two steps' state: the email, the code, their errors, and the runs that send and check. */
function useCodeForm(disabled: boolean, onStepChange?: (step: CodeStep) => void) {
	const send = useRunAction("send_sign_in_code")
	const verify = useRunAction("sign_in_with_code")
	const [step, setOwnStep] = useState<CodeStep>("email")
	// The screen hears of a new step in the same update, so it never draws both steps' surroundings.
	const setStep = (to: CodeStep) => {
		setOwnStep(to)
		onStepChange?.(to)
	}
	const [email, setEmail] = useState("")
	const [code, setCode] = useState("")
	const [error, setError] = useState<string>()
	const [alert, setAlert] = useState<string | null>(null)
	const [sentAt, setSentAt] = useState<number | null>(null)
	const canResend = useWaited(sentAt)
	const form = useRef<HTMLFormElement>(null)
	const busy = send.pending || verify.pending

	const sendCode = async () => {
		const found = emailError(email)
		setError(found)
		setAlert(null)
		if (found) return focusSoon(form)
		const result = await send.run({ email: email.trim() }, INLINE)
		if (!result.ok) return setAlert(result.message)
		setSentAt(Date.now())
		setCode("")
		setStep("code")
		focusSoon(form, "input[name=code]")
	}
	const signIn = async (digits: string) => {
		if (digits.length !== 6) {
			setError("Enter the 6-digit code from the email.")
			return focusSoon(form)
		}
		setError(undefined)
		setAlert(null)
		const result = await verify.run({ email: email.trim(), code: digits }, INLINE)
		if (result.ok) return rememberSignInMethod("email")
		setAlert(result.message)
		setCode("")
		focusSoon(form, "input[name=code]")
	}
	return {
		form,
		step,
		email,
		code,
		error,
		alert,
		busy,
		sending: send.pending,
		verifying: verify.pending,
		canResend,
		resend: () => void sendCode(),
		submit(event: FormEvent) {
			event.preventDefault()
			if (busy || disabled) return
			void (step === "email" ? sendCode() : signIn(code))
		},
		editEmail(event: { target: { value: string } }) {
			setEmail(event.target.value)
			setError(undefined)
		},
		editCode(event: { target: { value: string } }) {
			const digits = event.target.value.replace(/\D/g, "").slice(0, 6)
			setCode(digits)
			setError(undefined)
			if (digits.length === 6 && !busy) void signIn(digits)
		},
		startOver() {
			setStep("email")
			setAlert(null)
			setError(undefined)
			setSentAt(null)
			focusSoon(form, "input[name=email]")
		},
	}
}

type CodeForm = ReturnType<typeof useCodeForm>

function EmailStep({
	f,
	disabled,
	lastUsed,
}: {
	f: CodeForm
	disabled: boolean
	lastUsed: boolean
}) {
	const hint = useId()
	return (
		<>
			<Field
				label="Email"
				name="email"
				disabled={disabled}
				type="email"
				inputMode="email"
				autoComplete="email"
				autoCapitalize="none"
				spellCheck={false}
				value={f.email}
				onChange={f.editEmail}
				error={f.error}
			/>
			<Button
				type="submit"
				className="w-full gap-sm"
				disabled={disabled || f.busy}
				aria-busy={f.sending || undefined}
				aria-describedby={lastUsed ? hint : undefined}
			>
				<Icon name="email" />
				{f.sending ? "Sending a code…" : "Email me a code"}
				{lastUsed ? lastUsedBadge : null}
			</Button>
			{lastUsed ? <LastUsedHint id={hint} /> : null}
		</>
	)
}

function CodeEntry({ f, disabled }: { f: CodeForm; disabled: boolean }) {
	return (
		<>
			<p className="text-pretty text-subtitle text-label-secondary">
				We sent a code to <span className="text-label-primary">{f.email.trim()}</span>. It works for
				10 minutes.
			</p>
			<Field
				label="Code"
				name="code"
				disabled={disabled}
				inputMode="numeric"
				autoComplete="one-time-code"
				pattern="[0-9]*"
				maxLength={6}
				value={f.code}
				onChange={f.editCode}
				error={f.error}
				className="text-center font-mono text-title tracking-[0.4em]"
			/>
			<BusyButton type="submit" busy={f.verifying} label="Sign in" busyLabel="Signing in…" />
			<div className="flex flex-wrap justify-between gap-sm">
				<Button type="button" variant="quiet" size="sm" disabled={f.busy} onClick={f.startOver}>
					Use another email
				</Button>
				<Button
					type="button"
					variant="quiet"
					size="sm"
					disabled={f.busy || !f.canResend}
					onClick={f.resend}
				>
					Send a new code
				</Button>
			</div>
		</>
	)
}

export function EmailCodeSignIn({
	disabled = false,
	lastUsed = false,
	onStepChange,
	onPendingChange,
}: {
	disabled?: boolean
	lastUsed?: boolean
	onStepChange?(step: CodeStep): void
	onPendingChange?(pending: boolean): void
}) {
	const f = useCodeForm(disabled, onStepChange)
	useEffect(() => onPendingChange?.(f.busy), [f.busy, onPendingChange])
	return (
		<form ref={f.form} noValidate onSubmit={f.submit} className="flex flex-col gap-md">
			{f.alert ? <FormAlert>{f.alert}</FormAlert> : null}
			{f.step === "email" ? (
				<EmailStep f={f} disabled={disabled} lastUsed={lastUsed} />
			) : (
				<CodeEntry f={f} disabled={disabled} />
			)}
		</form>
	)
}
