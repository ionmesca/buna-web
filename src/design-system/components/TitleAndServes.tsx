// An editor's first card (native's Recipe section, in RecipeEditView and ImportReviewView): the
// title, then the serves, which steps and still takes a typed count.
import { useId } from "react"
import { cn } from "../cn"
import { EditorSection, FIELD_ROW, FIELD_TEXT } from "./EditorCard"
import { DOUBTED } from "./LineRows"
import { ServingsStepper } from "./ServingsStepper"

export interface TitleAndServesProps {
	title: string
	/** As typed; empty when there is none. */
	servings: string
	max: number
	/** What stops a save here. */
	problem?: string
	/** Fields the source was unclear about, and the words that say so. */
	doubt?: { title: boolean; servings: boolean; why: string }
	onTitle(title: string): void
	onServings(servings: string): void
}

export function TitleAndServes(props: TitleAndServesProps) {
	const { title, servings, max, problem, doubt } = props
	const id = useId()
	const why = `${id}-why`
	const untitled = title.trim() === ""
	const count = Number.parseInt(servings, 10) || 0
	return (
		<EditorSection label="Recipe" problem={problem}>
			{doubt ? (
				<span id={why} hidden>
					{doubt.why}
				</span>
			) : null}
			<div
				className={cn(FIELD_ROW, "rounded-t-card", doubt?.title && cn(DOUBTED, "overflow-clip"))}
			>
				<input
					aria-label="Title"
					aria-describedby={doubt?.title ? why : undefined}
					placeholder="Recipe title"
					aria-invalid={(untitled && problem !== undefined) || undefined}
					value={title}
					onChange={(event) => props.onTitle(event.target.value)}
					className={cn(FIELD_TEXT, "min-h-13 px-lg text-row-title")}
				/>
			</div>
			<div
				className={cn(
					"flex min-h-13 items-center justify-between gap-md rounded-b-card border-divider border-t-(length:--hairline) px-lg py-xs",
					doubt?.servings && cn(DOUBTED, "overflow-clip"),
				)}
			>
				<label htmlFor={id} className="text-body text-label-primary">
					Serves
				</label>
				<ServingsStepper
					fewer={count > 1}
					more={count < max}
					onStep={(delta) => props.onServings(String(count + delta))}
					className={cn(
						"has-[input:focus-visible]:shadow-[inset_0_0_0_1.5px_var(--color-label-secondary)] has-aria-invalid:shadow-[inset_0_0_0_1.5px_var(--color-status-error)]",
						doubt?.servings && "bg-card",
					)}
				>
					<input
						id={id}
						type="number"
						inputMode="numeric"
						min={1}
						max={max}
						aria-invalid={(problem !== undefined && !untitled) || undefined}
						aria-describedby={doubt?.servings ? why : undefined}
						value={servings}
						onChange={(event) => props.onServings(event.target.value)}
						className="w-10 bg-transparent text-center text-subtitle-strong text-label-primary tabular outline-hidden [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
					/>
				</ServingsStepper>
			</div>
		</EditorSection>
	)
}
