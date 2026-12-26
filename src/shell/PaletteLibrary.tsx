// What the command palette finds in the Library once something is typed: recipes with their picture,
// then collections, each opened by the same action its card runs. It sits under the commands, so a
// room's name still leads.
import { Command } from "cmdk"
import type { ReactNode } from "react"
import { useRunner } from "@/actions"
import { Thumb } from "@/design-system/components/Thumb"
import { Icon } from "@/design-system/icons/Icon"
import { useLibraryMatches } from "@/domains/library"
import { shellUi } from "./ui-store"

export const PALETTE_GROUP =
	"[&_[cmdk-group-heading]]:px-md [&_[cmdk-group-heading]]:pt-sm [&_[cmdk-group-heading]]:pb-xs [&_[cmdk-group-heading]]:text-group-label [&_[cmdk-group-heading]]:text-label-secondary"

export const PALETTE_ROW =
	"flex min-h-(--touch-target) cursor-default items-center gap-sm rounded-chip px-md text-body text-label-primary select-none pointer-fine:min-h-9 data-[selected=true]:bg-muted"

const NOTE = "px-md py-lg text-subtitle text-label-secondary"

/** Every row's picture stands in the same column, a recipe's photo or a collection's glyph. */
function Row({ value, name, picture, onPick }: RowProps) {
	return (
		<Command.Item value={value} onSelect={onPick} className={PALETTE_ROW}>
			<span className="grid size-7 shrink-0 place-items-center text-label-secondary">
				{picture}
			</span>
			<span className="min-w-0 flex-1 truncate">{name}</span>
		</Command.Item>
	)
}

interface RowProps {
	value: string
	name: string
	picture: ReactNode
	onPick(): void
}

export function PaletteLibrary({ query }: { query: string }) {
	const runner = useRunner()
	const { recipes, collections, complete, unread } = useLibraryMatches(query)
	const open = (action: string, input: Record<string, string>) => {
		shellUi.close("palette")
		void runner.run(action, input, { source: "palette" })
	}
	return (
		<>
			{complete ? <Command.Empty className={NOTE}>No matches</Command.Empty> : null}
			{recipes.length > 0 ? (
				<Command.Group heading="Recipes" className={PALETTE_GROUP}>
					{recipes.map(({ id, title, imageUrl }) => (
						<Row
							key={id}
							value={`recipe ${id}`}
							name={title}
							picture={<Thumb src={imageUrl} alt="" size={28} radius="chip" dish={title} />}
							onPick={() => open("open_recipe", { recipeId: id })}
						/>
					))}
				</Command.Group>
			) : null}
			{collections.length > 0 ? (
				<Command.Group heading="Collections" className={PALETTE_GROUP}>
					{collections.map(({ id, name }) => (
						<Row
							key={id}
							value={`collection ${id}`}
							name={name}
							picture={<Icon name="stack" size="sm" />}
							onPick={() => open("open_collection", { collectionId: id })}
						/>
					))}
				</Command.Group>
			) : null}
			{unread ? (
				<p role="status" className={NOTE}>
					{unread === "all"
						? "Couldn't load your library"
						: "Couldn't load the rest of your library"}
				</p>
			) : null}
		</>
	)
}
