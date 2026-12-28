// The last chip of a list: anything that isn't on it, in their own words. It opens a field. Used for what
// somebody can't eat (FoodChips), and for what they like (Habits). Leaving the field adds what is in it, and
// so does leaving the page: going on without pressing Add never loses anything.
import { type FocusEvent, type ReactNode, useEffect, useRef, useState } from "react"
import { cn } from "@/design-system/cn"
import { Chip } from "@/design-system/components/Chip"
import { Button } from "@/design-system/primitives/button"
import { Input } from "@/design-system/primitives/input"
import { useWarnOnLeaving } from "./use-warn-on-leaving"

/** Saves what was typed: null once it is, or why not. */
export type SaveTyped = (text: string) => Promise<string | null>

interface FieldProps {
	placeholder: string
	/** `undefined` is saved at once. */
	onAdd: (text: string) => ReturnType<SaveTyped> | undefined
	/** What stands in the field, and nothing once it is added. */
	onTyped?: (text: string) => void
}

/** Out from under the page's floating button. */
const inSight = (refusal: HTMLElement | null) => refusal?.scrollIntoView({ block: "center" })

function Field({
	placeholder,
	onAdd,
	onTyped,
	onClose,
}: FieldProps & {
	/** By a press on Add, or because the field was left. */
	onClose: (pressed: boolean) => void
}) {
	const [text, setText] = useState("")
	const [saving, setSaving] = useState(false)
	const [refused, setRefused] = useState<string | null>(null)
	/** What was handed on, taken or not: it isn't handed on again when the page goes. */
	const handed = useRef("")
	const add = async (pressed: boolean) => {
		if (saving) return
		handed.current = text
		const saved = text.trim() ? onAdd(text) : undefined
		if (saved) {
			setSaving(true)
			const why = await saved
			setSaving(false)
			setRefused(why)
			if (why) return
		}
		onTyped?.("")
		onClose(pressed)
	}
	useWarnOnLeaving(text.trim() !== "")
	const leave = useRef(() => {})
	useEffect(() => {
		leave.current = () => {
			if (text.trim() && text !== handed.current) void onAdd(text)
			onTyped?.("")
		}
	})
	useEffect(() => () => leave.current(), [])
	const left = (event: FocusEvent<HTMLFormElement>) => {
		// Another window came to the front: the field is still the one in use.
		if (document.activeElement === event.target) return
		if (!event.currentTarget.contains(event.relatedTarget)) void add(false)
	}
	return (
		<form
			className="flex w-full flex-wrap gap-sm"
			onSubmit={(event) => {
				event.preventDefault()
				void add(true)
			}}
			onBlur={left}
		>
			<Input
				autoFocus
				aria-label="Something else"
				aria-invalid={refused ? true : undefined}
				placeholder={placeholder}
				value={text}
				readOnly={saving}
				onChange={(event) => {
					setText(event.target.value)
					onTyped?.(event.target.value)
				}}
				enterKeyHint="done"
				maxLength={60}
				className="w-auto flex-1 basis-40"
			/>
			<Button type="submit" className={cn(saving && "opacity-60")}>
				Add
			</Button>
			{refused ? (
				<p role="alert" ref={inSight} className="w-full text-pretty text-body text-error-ink">
					{refused}
				</p>
			) : null}
		</form>
	)
}

export function SomethingElse({
	children = "Something else",
	className,
	...field
}: FieldProps & {
	/** What the chip says. */
	children?: ReactNode
	className?: string
}) {
	const [typing, setTyping] = useState(false)
	/** Set once a field was closed: the focus goes back to where it came from. */
	const back = useRef(false)
	if (typing)
		return (
			<Field
				{...field}
				onClose={(pressed) => {
					back.current = pressed
					setTyping(false)
				}}
			/>
		)
	return (
		<Chip
			size="lg"
			className={className}
			ref={(chip) => {
				if (chip && back.current) chip.focus()
				back.current = false
			}}
			onClick={() => setTyping(true)}
		>
			{children}
		</Chip>
	)
}
