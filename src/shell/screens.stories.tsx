// Whole screens of the real app in the demo household (fixtures/household/demo), frame and all, for
// looking at a room the way a person meets it: full, empty, loading, failed and offline. The phone
// stories open at 390; the toolbar's viewport, theme and density apply to all of them.
import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, screen, waitFor } from "storybook/test"
import {
	DemoApp,
	type DemoOptions,
	knownFindings,
	without,
} from "../../fixtures/household/demo-world"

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
export const PlanGrid = at("/plan?view=grid", "Fish tacos")
export const PlanHistory = at("/plan?tab=history", "Beef ragu with pappardelle")
export const PlanPhone = at("/plan", "Fish tacos", { phone: true })
export const PlanEmpty = at("/plan", "No meals planned", { arrange: without("mealSlots") })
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
export const LibraryPhone = at("/library", "Red lentil dal", { phone: true })
export const LibraryFailed = at("/library", "Couldn't load your library", { scene: "errors" })
export const LibraryEmpty = at("/library", "Bring a recipe you love", {
	arrange: without("recipes", "importJobs", "recipeCollections"),
})
export const Imports = at("/library/imports", "Waiting for a slot", { scene: "imports" })
export const ImportsPhone = at("/library/imports", "Waiting for a slot", {
	scene: "imports",
	phone: true,
})
export const Activity = at("/library/activity", "Cooked Yoghurt and berry bowls")

export const Read = at("/recipes/red-lentil-dal", "Ginger")
export const ReadPhone = at("/recipes/red-lentil-dal", "Ginger", { phone: true })
export const ReadImported = at("/recipes/lentil-curry", /Buna wrote the steps/)
export const ReadBare = at("/recipes/pizza-night", "Pizza night")
export const ReadMissing = at("/recipes/no-such-recipe", "This recipe isn't here")

// Cook dims the steps around the current one to 45%, under the contrast axe asks for, and its step
// wheel cannot take the focus. Both belong to Cook's own polish.
const COOK_FINDINGS = knownFindings("color-contrast", "scrollable-region-focusable")
export const Cook: Story = {
	...at("/recipes/red-lentil-dal/cook", "Step 1"),
	parameters: COOK_FINDINGS,
}
export const CookPhone: Story = {
	...at("/recipes/red-lentil-dal/cook", "Step 1", { phone: true }),
	parameters: COOK_FINDINGS,
}
export const CookNoSteps = at("/recipes/pizza-night/cook", "No steps for this recipe yet")

export const Chat = at("/chat", "Basil is on the list.")
export const ChatPhone = at("/chat", "Basil is on the list.", { phone: true })
export const ChatFailed = at("/chat", "Couldn't load the chat", { scene: "errors" })

export const ChatEmpty = at("/chat", "Ask Buna", { arrange: without("agentChatMessages") })

export const Onboarding = at("/plan", "Plan my meals", { scene: "empty" })

export const Settings = at("/settings", "Account")
export const SettingsHousehold = at("/settings/household", "Chris")
export const SettingsPhone: Story = {
	...at("/settings", "Account", { phone: true }),
	// The groups' h3 headings follow the page's h1 on a phone: Settings' own polish fixes the order.
	parameters: knownFindings("heading-order"),
}
