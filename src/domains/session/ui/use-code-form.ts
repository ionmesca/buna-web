// The state of signing in with a code by email (EmailCodeSignIn.tsx): the two steps, what was typed, what
// was refused, and the runs that send a code and check it.
import { type FormEvent, useEffect, useRef, useState } from "react"
import { useRunAction } from "@/actions"
import { rememberSignInMethod } from "../last-used"
import { focusSoon } from "./fields"

const INLINE = { failureShown: "inline" } as const
export const RESEND_AFTER_MS = 30_000

export type CodeStep = "email" | "code"

function emailError(email: string): string | undefined {
	if (!email.trim()) return "Enter your email address."
	if (!/^[^\s@]+@[^\s@]+$/.test(email.trim())) return "Enter a valid email address."
	return undefined
}

/** A new code can be asked for RESEND_AFTER_MS after the last one was sent. */
function useResend() {
	const [sentAt, setSentAt] = useState<number | null>(null)
	const [canResend, setCanResend] = useState(false)
	useEffect(() => {
		setCanResend(false)
		if (sentAt === null) return
		const timer = setTimeout(() => setCanResend(true), sentAt + RESEND_AFTER_MS - Date.now())
		return () => clearTimeout(timer)
	}, [sentAt])
	return { canResend, setSentAt }
}

/** What the page around the form hears of it (the table lays a dish for every digit). */
export interface CodeEvents {
	onStepChange?(step: CodeStep): void
	onDigits?(count: number): void
	/** Refused: an address that isn't one, a wrong code, a send that failed. */
	onRefused?(): void
}

/** The screen hears of a new step in the same update, so it never draws both steps' surroundings. */
function useStep(onStepChange: CodeEvents["onStepChange"]) {
	const [step, show] = useState<CodeStep>("email")
	const setStep = (to: CodeStep) => {
		show(to)
		onStepChange?.(to)
	}
	return [step, setStep] as const
}

/** The digits in the field. `typed` is what it holds now, for an answer that arrives later than the
 *  render that asked. */
function useDigits(onDigits: CodeEvents["onDigits"]) {
	const [code, show] = useState("")
	const typed = useRef("")
	const setCode = (digits: string) => {
		typed.current = digits
		show(digits)
		onDigits?.(digits.length)
	}
	return { code, typed, setCode }
}

/** What was refused last: `error` belongs under the field, `alert` above the form. */
function useRefusal(onRefused: CodeEvents["onRefused"]) {
	const [error, setError] = useState<string>()
	const [alert, setAlert] = useState<string | null>(null)
	const say = (said: { error?: string; alert?: string }) => {
		setError(said.error)
		setAlert(said.alert ?? null)
	}
	return {
		error,
		alert,
		clear: () => say({}),
		clearError: () => setError(undefined),
		refuse(said: { error?: string; alert?: string }) {
			say(said)
			onRefused?.()
		},
	}
}

/** How long an accepted code may take to become a session before the page offers another way again. */
const SESSION_WITHIN_MS = 10_000

/** The code was accepted: `accepted` while the session is on its way. */
function useAccepted() {
	const [accepted, setAccepted] = useState(false)
	useEffect(() => {
		if (!accepted) return
		const timer = setTimeout(() => setAccepted(false), SESSION_WITHIN_MS)
		return () => clearTimeout(timer)
	}, [accepted])
	const accept = () => {
		setAccepted(true)
		rememberSignInMethod("email")
	}
	return [accepted, accept] as const
}

interface CodeFormOptions extends CodeEvents {
	disabled: boolean
	/** Signed in, and on the way to the next page. */
	arrived: boolean
}

/** The two steps' state: the email, the code, what was refused, and the runs that send and check. */
export function useCodeForm({ disabled, arrived, ...events }: CodeFormOptions) {
	const send = useRunAction("send_sign_in_code")
	const verify = useRunAction("sign_in_with_code")
	const [step, setStep] = useStep(events.onStepChange)
	const [email, setEmail] = useState("")
	const { code, typed, setCode } = useDigits(events.onDigits)
	const { error, alert, clear, clearError, refuse } = useRefusal(events.onRefused)
	const { canResend, setSentAt } = useResend()
	const form = useRef<HTMLFormElement>(null)
	// Signed in, the form stays as it is until the next page is here: the code is used up.
	const [accepted, accept] = useAccepted()
	const verifying = verify.pending || accepted || arrived
	const busy = send.pending || verifying

	const sendCode = async () => {
		const found = emailError(email)
		if (found) {
			refuse({ error: found })
			return focusSoon(form)
		}
		clear()
		const result = await send.run({ email: email.trim() }, INLINE)
		if (!result.ok) {
			// The code they have still counts: digits typed while the new one was asked for sign in now.
			if (typed.current.length === 6) return signIn(typed.current)
			return refuse({ alert: result.message })
		}
		setSentAt(Date.now())
		setCode("")
		setStep("code")
		focusSoon(form, "input[name=code]")
	}
	const signIn = async (digits: string) => {
		if (digits.length !== 6) {
			refuse({ error: "Enter the 6-digit code from the email." })
			return focusSoon(form)
		}
		clear()
		const result = await verify.run({ email: email.trim(), code: digits }, INLINE)
		if (result.ok) return accept()
		refuse({ alert: result.message })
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
		verifying,
		canResend,
		resend: () => void sendCode(),
		submit(event: FormEvent) {
			event.preventDefault()
			if (busy || disabled) return
			void (step === "email" ? sendCode() : signIn(code))
		},
		editEmail(event: { target: { value: string } }) {
			setEmail(event.target.value)
			clearError()
		},
		editCode(event: { target: { value: string } }) {
			const digits = event.target.value.replace(/\D/g, "").slice(0, 6)
			setCode(digits)
			clearError()
			if (digits.length === 6 && !busy) void signIn(digits)
		},
		startOver() {
			setStep("email")
			setCode("")
			clear()
			setSentAt(null)
			focusSoon(form, "input[name=email]")
		},
	}
}

export type CodeForm = ReturnType<typeof useCodeForm>
