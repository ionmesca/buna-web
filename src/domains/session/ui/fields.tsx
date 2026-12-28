// Form parts the session pages share: a labelled field whose error sits beside it (described by,
// invalid), a password field with a Show/Hide text toggle, the form-level alert, and an in-app link
// (a real anchor, so it opens in a new tab and reads as a link, that navigates without a reload).
import {
	type ComponentProps,
	type MouseEvent,
	type ReactNode,
	type RefObject,
	useEffect,
	useId,
	useState,
} from "react"
import { cn } from "@/design-system/cn"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import { Input } from "@/design-system/primitives/input"

type InputProps = Omit<ComponentProps<typeof Input>, "id" | "aria-invalid" | "aria-describedby">

export interface FieldProps extends InputProps {
	label: string
	error?: string
	/** A quiet hint under the field, shown when there is no error. */
	hint?: string
	/** Rendered inside the field, at its end (the password toggle). */
	trailing?: ReactNode
}

export function Field({ label, error, hint, trailing, className, ...input }: FieldProps) {
	const id = useId()
	const note = error ?? hint
	return (
		<div className="flex flex-col gap-1.5">
			<label htmlFor={id} className="text-subtitle-strong text-label-primary">
				{label}
			</label>
			<div className="relative flex">
				<Input
					id={id}
					aria-invalid={error ? true : undefined}
					aria-describedby={note ? `${id}-note` : undefined}
					className={cn(trailing && "pr-16", className)}
					{...input}
				/>
				{trailing ? (
					<span className="absolute inset-y-0 right-1 flex items-center">{trailing}</span>
				) : null}
			</div>
			{note ? (
				<p
					id={`${id}-note`}
					className={cn("text-caption", error ? "text-error-ink" : "text-label-secondary")}
				>
					{note}
				</p>
			) : null}
		</div>
	)
}

/** Somebody is at the password field: it is hidden, or shown. Null once they left it. */
export type AtPassword = "hidden" | "shown" | null

/** A password field; "Show" reveals what was typed until "Hide". */
export function PasswordField({
	onAtPassword,
	...props
}: Omit<FieldProps, "type" | "trailing"> & { onAtPassword?(at: AtPassword): void }) {
	const [shown, setShown] = useState(false)
	const [inside, setInside] = useState(false)
	useEffect(() => {
		onAtPassword?.(inside ? (shown ? "shown" : "hidden") : null)
	}, [inside, shown, onAtPassword])
	const at = { onFocus: () => setInside(true), onBlur: () => setInside(false) }
	return (
		<Field
			{...props}
			{...at}
			type={shown ? "text" : "password"}
			autoCapitalize="none"
			autoCorrect="off"
			spellCheck={false}
			trailing={
				<button
					type="button"
					{...at}
					disabled={props.disabled}
					// Whoever is typing goes on typing: a press doesn't take them out of the field.
					onMouseDown={(event) => event.preventDefault()}
					onClick={() => setShown((value) => !value)}
					aria-label={shown ? "Hide password" : "Show password"}
					aria-pressed={shown}
					className={cn(
						"min-h-9 rounded-chip px-sm text-subtitle-strong text-label-secondary",
						"pointer-coarse:min-h-(--touch-target) [@media(hover:hover)]:hover:bg-fill-hover",
						"transition-[background-color] duration-(--dur-hover) ease-out",
					)}
				>
					{shown ? "Hide" : "Show"}
				</button>
			}
		/>
	)
}

/** The form-level message: why the whole form was refused, and what to do next. */
export function FormAlert({ children, action }: { children: ReactNode; action?: ReactNode }) {
	return (
		<div
			role="alert"
			className="flex items-start gap-sm rounded-row bg-error-surface px-md py-sm text-subtitle text-error-ink"
		>
			<Icon name="warning" className="mt-0.5" />
			<div className="flex min-w-0 flex-col gap-xs">
				<p className="text-pretty">{children}</p>
				{action}
			</div>
		</div>
	)
}

/** An in-app link: a real anchor, navigated in place with `go` on a plain click. */
export function AppAnchor({
	to,
	go,
	children,
	className,
}: {
	to: string
	go: (to: string) => void
	children: ReactNode
	className?: string
}) {
	const onClick = (event: MouseEvent<HTMLAnchorElement>) => {
		if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0)
			return
		event.preventDefault()
		go(to)
	}
	return (
		<a
			href={to}
			onClick={onClick}
			className={cn(
				"rounded-xs font-semibold text-label-primary underline decoration-separator underline-offset-4",
				"[@media(hover:hover)]:hover:decoration-label-primary transition-[text-decoration-color] duration-(--dur-hover) ease-out",
				className,
			)}
		>
			{children}
		</a>
	)
}

/** After the next paint, focuses the form's first invalid field (or the field `selector` names). */
export function focusSoon(
	form: RefObject<HTMLFormElement | null>,
	selector = "[aria-invalid=true]",
) {
	requestAnimationFrame(() => form.current?.querySelector<HTMLInputElement>(selector)?.focus())
}

/**
 * The page's one affirmative act. While its run is in flight it reads "…ing" and refuses presses,
 * but keeps its full colour (native: a working primary keeps its on-solid ink, it is not dimmed).
 */
export function BusyButton({
	busy,
	label,
	busyLabel,
	disabled = false,
	className,
	...button
}: Omit<ComponentProps<typeof Button>, "children" | "variant"> & {
	busy: boolean
	label: string
	busyLabel: string
}) {
	return (
		<Button
			variant="affirmative"
			disabled={busy || disabled}
			aria-busy={busy || undefined}
			className={cn(
				"w-full",
				busy && "disabled:cursor-progress disabled:opacity-100 data-disabled:opacity-100",
				className,
			)}
			{...button}
		>
			{busy ? busyLabel : label}
		</Button>
	)
}
