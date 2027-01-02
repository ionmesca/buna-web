// Chat's parts: each kind of line in the thread, receipts with their Undo, result cards, the
// composer, History, and every state in which there is no conversation to show.
import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, screen, waitFor } from "storybook/test"
import { dishPhoto } from "../../../../fixtures/household/demo/photos"
import { DemoParts, Gallery, State } from "../../../../fixtures/household/demo-world"
import { type ChatResult, changeFromWire, groupChanges } from "../rules"
import { Composer } from "./Composer"
import { EmptyRoom, Gate, ThreadSkeleton } from "./Empty"
import { HistoryDialog } from "./History"
import { Markdown } from "./Markdown"
import { ReceiptGroup } from "./Receipts"
import { Results } from "./Results"
import { Failed, Reply, UserBubble, Working } from "./Rows"

const meta = { title: "Chat" } satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

const nothing = () => {}
const inChat = (children: React.ReactNode) => () => (
	<DemoParts path="/chat">
		<Gallery>{children}</Gallery>
	</DemoParts>
)
const line = { above: "row" as const }
const said = { ...line, kind: "user" as const, pending: false, queued: false }
const reply = {
	...line,
	kind: "reply" as const,
	reasoning: "",
	streaming: false,
	interrupted: false,
}

export const Lines: Story = {
	render: inChat(
		<>
			<UserBubble row={{ ...said, key: "u1", text: "What can I make with the spinach?" }} />
			<UserBubble
				row={{
					...said,
					key: "u2",
					pending: true,
					text: "And something for Sunday, when there will be six of us, two of whom don't eat meat and one who says they don't like lentils but always has seconds.",
				}}
			/>
			<Working row={{ ...line, kind: "working", key: "w1" }} />
			<Working row={{ ...line, kind: "working", key: "w2", label: "Checking your pantry" }} />
			<UserBubble row={{ ...said, key: "u3", queued: true, text: "And milk" }} />
			<Reply row={{ ...reply, key: "r1", text: "Dal, in about half an hour." }} />
			<Reply
				row={{
					...reply,
					key: "r2",
					text: "The spinach goes in at the very end, so",
					streaming: true,
				}}
			/>
			<Reply row={{ ...reply, key: "r3", text: "I was going to say that", interrupted: true }} />
			<Failed
				row={{
					...line,
					kind: "failed",
					key: "f1",
					message: "That didn't go through.",
					retry: "What can I make with the spinach?",
				}}
				onRetry={nothing}
			/>
		</>,
	),
}

export const LongReply: Story = {
	render: inChat(
		<Markdown
			text={[
				"Three ways to use the spinach, **quickest first**:",
				"",
				"1. Stir it through the dal for the last minute.",
				"2. Wilt it with garlic and put an egg on top.",
				"3. Blend it into a sauce for the pasta.",
				"",
				"You already have:",
				"",
				"- red lentils",
				"- garlic and ginger",
				"- half a tin of coconut milk",
				"",
				"The [dal](/recipes/red-lentil-dal) is the one you liked last time.",
				"",
				"## If you cook for six",
				"",
				"1. Double the lentils and the stock.",
				"   - keep the salt back until the end",
				"",
				"2. Start the rice when the lentils go soft.",
			].join("\n")}
		/>,
	),
}

const WIRE = {
	list: {
		kind: "add_shopping_items",
		operation: "add",
		shoppingItems: [
			{ itemId: "1", name: "basil" },
			{ itemId: "2", name: "limes", amount: 4 },
			{ itemId: "3", name: "coconut milk", amount: 2, unit: "tins" },
		],
	},
	meal: {
		kind: "plan_slot",
		operation: "add",
		date: new Date().toLocaleDateString("en-CA"),
		mealType: "dinner",
		recipeTitle: "Red lentil dal",
	},
	memory: { kind: "memory_update", operation: "update", summary: "Memory updated: people" },
	refused: { kind: "add_shopping_items", operation: "failed", summary: "The list was busy" },
}
function Receipt({
	of,
	undone = false,
	undoing = false,
}: {
	of: Array<keyof typeof WIRE>
	undone?: boolean
	undoing?: boolean
}) {
	const changes = of.map((name) => changeFromWire(WIRE[name], `run:${of.join()}`))
	return groupChanges(changes).map((group) => (
		<ReceiptGroup
			key={group.runId}
			group={group}
			undone={undone}
			undoing={undoing}
			onUndo={nothing}
		/>
	))
}
export const Receipts: Story = {
	render: inChat(
		<>
			<State name="Added to the list">
				<Receipt of={["list"]} />
			</State>
			<State name="Planned, and the list with it">
				<Receipt of={["meal", "list"]} />
			</State>
			<State name="Planned, with the list and what it learned">
				<Receipt of={["meal", "list", "memory"]} />
			</State>
			<State name="Remembered">
				<Receipt of={["memory"]} />
			</State>
			<State name="Undoing">
				<Receipt of={["meal"]} undoing />
			</State>
			<State name="Undone">
				<Receipt of={["meal"]} undone />
			</State>
			<State name="Didn't happen">
				<Receipt of={["refused"]} />
			</State>
		</>,
	),
}

const suggestion: ChatResult = {
	id: "rec1",
	kind: "recipe_recommendation",
	state: "recommended",
	title: "Red lentil dal",
	subtitle: "35 min",
	reason: "You have the lentils, and it uses the spinach.",
	imageUrl: dishPhoto("red-lentil-dal"),
	recipeSlug: "red-lentil-dal",
	accept: { recommendationId: "rec1", label: "Use" },
}
export const ResultCards: Story = {
	render: inChat(
		<Results
			onAccept={nothing as never}
			results={[
				suggestion,
				{
					...suggestion,
					id: "rec2",
					title: "Fish tacos",
					imageUrl: dishPhoto("fish-tacos"),
					state: "accepted",
					accept: undefined,
				},
				{
					...suggestion,
					id: "rec3",
					title: "Slow-cooked aubergine caponata with toasted almonds and raisins",
					imageUrl: undefined,
				},
			]}
		/>,
	),
}

export const Composers: Story = {
	render: inChat(
		<>
			<State name="Ready">
				<Composer streaming={false} onSend={async () => true} onStop={nothing} onTalk={nothing} />
			</State>
			<State name="Buna is answering">
				<Composer streaming onSend={async () => true} onStop={nothing} />
			</State>
			<State name="In the phone bar's row">
				<Composer streaming={false} onSend={async () => true} onStop={nothing} inBar />
			</State>
			<State name="Off">
				<Composer streaming={false} onSend={async () => true} onStop={nothing} disabled />
			</State>
		</>,
	),
}

export const History: Story = {
	render: inChat(<HistoryDialog open onOpenChange={nothing} onPick={nothing} />),
	play: () => waitFor(() => expect(screen.getByRole("dialog")).toBeVisible()),
}

/** Tonight's dinner and what to ask about it; the first time, what there is to ask at all. */
export const Opening: Story = { render: inChat(<EmptyRoom asked onAsk={nothing} />) }
export const TheVeryFirstTime: Story = {
	render: inChat(<EmptyRoom asked={false} onAsk={nothing} />),
}
export const Gates: Story = {
	render: inChat(
		<>
			<State name="Off on this Buna">
				<Gate gate="off" owner />
			</State>
			<State name="Out of messages">
				<Gate gate="quota" owner />
			</State>
			<State name="Out of messages, under an answer in Cook">
				<Gate gate="quota" owner brief />
			</State>
			<State name="Not in the plan, for a member">
				<Gate gate="not_entitled" owner={false} />
			</State>
		</>,
	),
}
export const Loading: Story = { render: () => <ThreadSkeleton /> }
