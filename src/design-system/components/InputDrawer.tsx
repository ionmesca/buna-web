// The one form sheet (native InputDrawer.swift): a title, the fields on one card split by a
// hairline, each under its small label, and one main button that stays dimmed until the form is
// ready. The button sits outside the scrolling part, so neither a long form nor the software
// keyboard covers it. The first typing field takes focus; Enter in a one-line field submits.
import {
	type ComponentProps,
	type FormEvent,
	type ReactNode,
	useCallback,
	useId,
	useRef,
} from "react"
import { cn } from "../cn"
import { Button } from "../primitives/button"
import {
	Drawer,
	DrawerContent,
	type DrawerContentProps,
	DrawerDescription,
	DrawerFooter,
	DrawerHeader,
	DrawerSection,
	DrawerTitle,
} from "../primitives/drawer"
import { focusInPlace } from "../primitives/sheet-keyboard"

export interface InputDrawerProps {
	open?: boolean
	onOpenChange(open: boolean): void
	title: string
	description?: string
	/** What the form already carries, over its fields: the photos to send with it. */
	above?: ReactNode
	/** The fields: InputDrawerField, each a row of the one card. */
	fields: ReactNode
	/** What the form holds besides its fields: a notice, a choice. */
	children?: ReactNode
	/** The main button's verb ("Add"). */
	action: string
	/** `ordinary` when the button commits nothing ("Done"). Default `affirmative`. */
	tone?: "affirmative" | "ordinary"
	/** The form can be sent; until then the button is dimmed. */
	ready: boolean
	onSubmit(): void
	/** Quiet ways out of this form into another, under the main button (left of it on desktop). */
	more?: ReactNode
	/** The desktop width: `narrow` (default) for a short form. */
	size?: DrawerContentProps["size"]
}

/** On a phone they stack; over the software keyboard there is no room for that and the field, so they
 *  share one line, each on two lines of its own if it must. */
const MORE = cn(
	"contents max-desktop:in-data-keyboard:flex max-desktop:in-data-keyboard:gap-xs",
	"max-desktop:in-data-keyboard:*:min-w-0 max-desktop:in-data-keyboard:*:flex-1 max-desktop:in-data-keyboard:*:whitespace-normal",
	"max-desktop:in-data-keyboard:*:px-xs max-desktop:in-data-keyboard:*:text-subtitle-strong max-desktop:in-data-keyboard:*:text-balance",
)

export function InputDrawer({
	open = true,
	onOpenChange,
	title,
	description,
	above,
	fields,
	children,
	action,
	tone = "affirmative",
	ready,
	onSubmit,
	more,
	size = "narrow",
}: InputDrawerProps) {
	const id = useId()
	const form = useRef<HTMLFormElement>(null)
	const firstField = useCallback(
		() => form.current?.querySelector<HTMLElement>("input:not([type=radio]), textarea"),
		[],
	)
	const submit = (event: FormEvent) => {
		event.preventDefault()
		if (ready) onSubmit()
	}
	return (
		<Drawer open={open} onOpenChange={onOpenChange}>
			<DrawerContent size={size} initialFocus={firstField}>
				<DrawerHeader>
					<DrawerTitle>{title}</DrawerTitle>
					{description ? <DrawerDescription>{description}</DrawerDescription> : null}
				</DrawerHeader>
				<form ref={form} id={id} noValidate onSubmit={submit} className="flex flex-col gap-lg">
					{above}
					<DrawerSection className="shrink-0">{fields}</DrawerSection>
					{children}
				</form>
				<DrawerFooter>
					{/* Keyed: when the sheet turns into another form, focus never waits on its button. */}
					<Button key={title} type="submit" form={id} variant={tone} size="block" disabled={!ready}>
						{action}
					</Button>
					{more ? <div className={MORE}>{more}</div> : null}
				</DrawerFooter>
			</DrawerContent>
		</Drawer>
	)
}

const CONTROL =
	"w-full min-w-0 bg-transparent px-lg pt-[5px] pb-md text-body text-label-primary outline-hidden placeholder:text-placeholder"

export interface InputDrawerFieldProps
	extends Pick<
		ComponentProps<"input">,
		| "type"
		| "inputMode"
		| "placeholder"
		| "maxLength"
		| "autoCapitalize"
		| "enterKeyHint"
		| "autoFocus"
		| "readOnly"
	> {
	label: string
	value: string
	onValueChange(value: string): void
	/** Several lines, this many to start with; it grows with its text. */
	rows?: number
	invalid?: boolean
	/** What is wrong, under the field (it marks the field invalid by itself). */
	problem?: string | null
}

/** One field: its small label, the text, and what is wrong with it. */
export function InputDrawerField({
	label,
	value,
	onValueChange,
	rows,
	invalid,
	problem,
	type = "text",
	autoFocus = false,
	...props
}: InputDrawerFieldProps) {
	const id = useId()
	const control = {
		...props,
		ref: autoFocus ? focusInPlace : undefined,
		id,
		value,
		autoComplete: "off",
		"aria-invalid": invalid || problem ? true : undefined,
		"aria-describedby": problem ? `${id}-problem` : undefined,
	}
	return (
		<div
			className={cn(
				"flex flex-col first:rounded-t-card last:rounded-b-card",
				// The quiet inner line of a field (primitives/input.tsx), drawn by the row that holds it.
				"transition-[box-shadow] duration-(--dur-hover) ease-out",
				"has-focus-visible:shadow-[inset_0_0_0_1.5px_var(--color-label-secondary)] has-focus-visible:duration-0",
				"has-aria-invalid:shadow-[inset_0_0_0_1.5px_var(--color-status-error)]",
				"has-aria-invalid:has-focus-visible:shadow-[inset_0_0_0_2.5px_var(--color-status-error)]",
			)}
		>
			<label htmlFor={id} className="cursor-text px-lg pt-md text-group-label text-label-secondary">
				{label}
			</label>
			{rows ? (
				<textarea
					{...control}
					rows={rows}
					onChange={(event) => onValueChange(event.currentTarget.value)}
					className={cn(CONTROL, "max-h-[40dvh] resize-none [field-sizing:content]")}
					// The lines asked for, plus the row's own room around them.
					style={{ minHeight: `calc(${rows}lh + 5px + var(--spacing-md))` }}
				/>
			) : (
				<input
					{...control}
					type={type}
					onChange={(event) => onValueChange(event.currentTarget.value)}
					className={CONTROL}
				/>
			)}
			{problem ? (
				<p id={`${id}-problem`} className="-mt-xs px-lg pb-md text-caption text-error-ink">
					{problem}
				</p>
			) : null}
		</div>
	)
}
