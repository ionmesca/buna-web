// Whole screens of the real app in the demo household (fixtures/household/demo), frame and all, for
// looking at a room the way a person meets it: full, empty, loading, failed and offline. The phone
// stories open at 390; the toolbar's viewport, theme and density apply to all of them.
import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, screen, userEvent, waitFor } from "storybook/test"
import { cooksInHand } from "@/lib/cook-in-hand"
import { DemoApp, type DemoOptions, without } from "../../fixtures/household/demo-world"

const meta = {
	title: "Screens",
	parameters: { layout: "fullscreen" },
} satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

const PHONE = { viewport: { value: "phone", isRotated: false } }
const DESKTOP = { viewport: { value: "desktop", isRotated: false } }

/** The app at `path`, ready once `sees` is on screen. */
const at = (
	path: string,
	sees: string | RegExp,
	{ phone = false, ...options }: DemoOptions & { phone?: boolean } = {},
): Story => ({
	globals: phone ? { ...PHONE, density: "comfortable" } : { ...DESKTOP, density: "compact" },
	render: () => <DemoApp path={path} {...options} />,
	play: async () => {
		await waitFor(() => expect(screen.getAllByText(sees)[0]).toBeVisible(), { timeout: 5000 })
	},
})

export const Plan = at("/plan", "Fish tacos")
export const PlanCalendar = at("/plan?view=calendar", "Tonight")
export const PlanHistory = at("/plan?tab=history", "Beef ragu with pappardelle")
export const PlanPhone = at("/plan", "Fish tacos", { phone: true })
export const PlanEmpty = at("/plan", /^What's for dinner to(night|morrow)\?$/, {
	arrange: without("mealSlots"),
})
/** Nothing is planned after tonight: the next evening is asked for under it. */
export const PlanNextEvening = at("/plan", "Have it tomorrow", { scene: "tonight", phone: true })
export const PlanFailed = at("/plan", "Couldn't load your plan", { scene: "errors" })

export const Shopping = at("/shopping", "Limes")
export const ShoppingByRecipe = at("/shopping?group=recipe", "Added by you")
export const ShoppingPantry = at("/shopping?tab=pantry", "Quinoa")
export const ShoppingPhone = at("/shopping", "Limes", { phone: true })
export const ShoppingFailed = at("/shopping", "Couldn't load your list", { scene: "errors" })

export const ShoppingEmpty = at("/shopping", "Nothing to buy", {
	arrange: without("shoppingItems"),
})

export const Library = at("/library", "Red lentil dal")
/** A recipe open beside its list: two cards on the table. */
export const LibraryReading = at("/library?read=red-lentil-dal", "Red lentils")
export const LibraryPhone = at("/library", "Red lentil dal", { phone: true })
export const LibraryFailed = at("/library", "Couldn't load your library", { scene: "errors" })
export const LibraryEmpty = at("/library", "Bring a recipe you love", {
	arrange: without("recipes", "importJobs", "recipeCollections"),
})
export const AddARecipe = at("/library?sheet=import", "Waiting for a slot", { scene: "imports" })
export const AddARecipePhone = at("/library?sheet=import", "Waiting for a slot", {
	scene: "imports",
	phone: true,
})
export const Activity = at("/library/activity", /planned 3 dinners/)
export const ActivityPhone = at("/library/activity", /planned 3 dinners/, { phone: true })
export const ActivityEmpty = at("/library/activity", "No activity yet", {
	arrange: (db) => {
		without("auditLog")(db)
		without("cookLogs")(db)
	},
})
export const ActivityFailed = at("/library/activity", "Couldn't load activity", { scene: "errors" })

export const Read = at("/recipes/red-lentil-dal", "Ginger")
export const ReadPhone = at("/recipes/red-lentil-dal", "Ginger", { phone: true })
export const ReadImported = at("/recipes/lentil-curry", /Buna wrote the steps/)
export const ReadBare = at("/recipes/pizza-night", "Pizza night")
export const ReadMissing = at("/recipes/no-such-recipe", "This recipe isn't here")

export const Cook = at("/recipes/red-lentil-dal/cook", "Step 1")
export const CookPhone = at("/recipes/red-lentil-dal/cook", "Step 1", { phone: true })
/** Begun and put down: the way back stands in its pill, over the page the cook was opened from. */
const putDown = (options: { phone?: boolean } = {}): Story => {
	const cook = at("/recipes/red-lentil-dal/cook", "Step 1", options)
	return {
		...cook,
		beforeEach: () => () => {
			for (const { key } of cooksInHand.get()) cooksInHand.drop(key)
			localStorage.removeItem("buna.cook.recipe.red-lentil-dal")
		},
		play: async (context) => {
			await cook.play?.(context)
			await userEvent.click(screen.getByRole("button", { name: "Next step" }))
			await userEvent.click(screen.getByRole("button", { name: "Put it down for a moment" }))
			await waitFor(() => expect(document.querySelector("[data-cook-pill]")).toBeVisible(), {
				timeout: 5000,
			})
		},
	}
}
export const CookPutDown = putDown()
export const CookPutDownPhone = putDown({ phone: true })
export const Done = at("/recipes/red-lentil-dal/done", "Enjoy your meal")
export const DonePhone = at("/recipes/red-lentil-dal/done", "Enjoy your meal", { phone: true })
export const CookNoSteps = at("/recipes/pizza-night/cook", "No steps for this recipe yet")

export const Chat = at("/chat", "Basil is on the list.")
export const ChatPhone = at("/chat", "Basil is on the list.", { phone: true })
export const ChatFailed = at("/chat", "Couldn't load the chat", { scene: "errors" })

export const ChatEmpty = at("/chat", "Ask Buna", { arrange: without("agentChatMessages") })

export const Onboarding = at("/plan", "Who plans with you?", { scene: "new" })
export const OnboardingPhone = at("/onboarding/choose", "Red lentil curry", {
	scene: "new",
	phone: true,
})

export const Settings = at("/settings", "This device")
export const SettingsHousehold = at("/settings/household", "Chris")
export const SettingsAgents = at("/settings/agents", "Connected")
/** One agent's steps in the card beside the page; on a phone, a sheet. */
export const SettingsConnect = at("/settings/agents?connect=claudeAI", "Copy address")
export const SettingsConnectPhone = at("/settings/agents?connect=claudeAI", "Copy address", {
	phone: true,
})
/** None connected yet: the agents stand beside the page by themselves. */
export const SettingsAgentsEmpty = at("/settings/agents", "No agents yet", {
	arrange: without("bearerTokens"),
})
export const SettingsPhone = at("/settings", "Agents", { phone: true })
/** Nothing chosen yet: "Not set" everywhere, and no way down from it. */
export const SettingsFoodUnset = at("/settings/food", "Cooking for", {
	phone: true,
	arrange: ({ db }) => {
		for (const { _id } of db.all("households"))
			db.patch(_id, { defaultServings: undefined, schedule: undefined })
	},
})
/** Nobody has to stay: with another owner in the household, an owner can leave it too. */
export const SettingsHouseholdLeave = at("/settings/household", "Leave household", {
	phone: true,
	arrange: ({ db }) => {
		for (const { _id } of db.all("householdMembers")) db.patch(_id, { role: "owner" })
	},
})
export const JoinHousehold = at("/join?token=invite-demo-pending", "Join Ana's Kitchen", {
	phone: true,
})
