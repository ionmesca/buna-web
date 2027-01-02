// Safety, under Food (native HouseholdContextGroups): the rules about what somebody here can't have, and the
// ones Buna suggests from what was said in chat. A suggestion counts for nothing until a person accepts it.
import { useRunAction } from "@/actions"
import { cn } from "@/design-system/cn"
import { IconButton } from "@/design-system/components/IconButton"
import { Button } from "@/design-system/primitives/button"
import { type SafetySuggestion, useSafetyRules, useSafetySuggestions } from "../data"
import { Group, ROW_BUTTON, Row, TRAILING_ICON } from "./parts"
import { LoadError } from "./states"

/** What a yes does: the button's one word, and every rule it touches for who can't see the row. */
function asked({ adds, removes }: SafetySuggestion) {
	const [written, gone] = [adds.join(", "), removes.join(", ")]
	if (!gone) return { verb: "Add", words: written }
	if (!written) return { verb: "Remove", words: gone }
	return { verb: "Change", words: `${gone} to ${written}` }
}

function Suggestion({ suggestion }: { suggestion: SafetySuggestion }) {
	const accept = useRunAction("accept_safety_suggestion")
	const dismiss = useRunAction("dismiss_safety_suggestion")
	const { id, adds, removes, full } = suggestion
	const { verb, words } = asked(suggestion)
	const answering = accept.pending || dismiss.pending
	return (
		<Row
			wraps
			title={
				<>
					{removes.map((rule) => (
						<del key={rule} className="block text-label-secondary">
							{rule}
						</del>
					))}
					{adds.map((rule) => (
						<span key={rule} className="block">
							{rule}
						</span>
					))}
				</>
			}
			detail={
				full ? "No room for this rule. Shorten another one in chat first." : "Suggested by Buna"
			}
			trailing={
				<span className={cn("flex shrink-0 items-center gap-sm", TRAILING_ICON)}>
					{full ? null : (
						<Button
							size="sm"
							variant="affirmative"
							className={ROW_BUTTON}
							disabled={answering}
							aria-label={`${verb} ${words}`}
							onClick={() => void accept.run({ id })}
						>
							{verb}
						</Button>
					)}
					<IconButton
						aria-label={`Dismiss ${words}`}
						icon="close"
						register="content"
						disabled={answering}
						onClick={() => void dismiss.run({ id, rule: words })}
					/>
				</span>
			}
		/>
	)
}

/** Under the household's preferences, so nothing above it moves when it arrives. The rules show even where
 *  the suggestions can't be read. */
export function SafetyRules() {
	const rules = useSafetyRules()
	const suggestions = useSafetySuggestions()
	if (rules.status === "error")
		return <LoadError message={rules.error.message} retry={rules.retry} />
	if (rules.status !== "ready" || suggestions.status === "loading") return null
	const suggested = suggestions.status === "ready" ? suggestions.data : []
	return (
		<>
			{rules.data.length + suggested.length > 0 ? (
				<Group label="Safety">
					{suggested.map((suggestion) => (
						<Suggestion key={suggestion.id} suggestion={suggestion} />
					))}
					{rules.data.map((rule) => (
						<Row key={rule} title={rule} />
					))}
				</Group>
			) : null}
			{suggestions.status === "error" ? (
				<LoadError message={suggestions.error.message} retry={suggestions.retry} />
			) : null}
		</>
	)
}
