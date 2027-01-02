// The shell's own parts: the frame's sidebar and tab capsule, its overlays (the palette, +, Ask, the
// Shortcuts sheet), what it says when something is wrong, and the calm pages outside the frame.
import type { Meta, StoryObj } from "@storybook/react-vite"
import { useEffect } from "react"
import { expect, screen, userEvent, waitFor } from "storybook/test"
import { useScreenContext } from "@/context"
import { DemoApp, DemoParts, Gallery, State } from "../../fixtures/household/demo-world"
import { Kbd } from "./Kbd"
import { couldNotOpen, LOAD_TROUBLE, LoadTrouble, sayUpdated } from "./LoadTrouble"
import { NavLink } from "./NavLink"
import { NotFoundScreen } from "./NotFoundScreen"
import { ReconnectPill } from "./ReconnectPill"
import { ScreenFrame } from "./ScreenFrame"
import { BootFailedScreen, RouteErrorScreen, SetupScreen } from "./SetupScreen"
import { Sidebar } from "./Sidebar"
import { TabCapsule } from "./TabCapsule"

const meta = {
	title: "Shell",
	parameters: { layout: "fullscreen" },
} satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

const PHONE = { viewport: { value: "phone", isRotated: false }, density: "comfortable" }
const DESKTOP = { viewport: { value: "desktop", isRotated: false }, density: "compact" }

const seen = (name: RegExp | string, role = "dialog") =>
	waitFor(() => expect(screen.getByRole(role, { name })).toBeVisible(), { timeout: 5000 })

export const DesktopSidebar: Story = {
	globals: DESKTOP,
	render: () => (
		<DemoParts>
			<div className="h-dvh w-60">
				<Sidebar />
			</div>
		</DemoParts>
	),
	play: () => seen(/^Want to Try/, "link"),
}

export const PhoneTabs: Story = {
	globals: PHONE,
	render: () => (
		<DemoParts>
			<div className="h-dvh" />
			<TabCapsule />
		</DemoParts>
	),
	play: () => seen("Rooms", "navigation"),
}

/** What Chat says while its composer is up. */
function ComposerUp() {
	useScreenContext("chat", "ui", { open: true, frame: "room", gate: "open" })
	return null
}
export const PhoneTabsInChat: Story = {
	globals: PHONE,
	render: () => (
		<DemoParts path="/chat">
			<div data-shell="mobile" className="h-dvh">
				<ComposerUp />
				<TabCapsule />
			</div>
		</DemoParts>
	),
	play: () => seen("Rooms", "button"),
}

export const Palette: Story = {
	globals: DESKTOP,
	render: () => <DemoApp path="/plan" open="palette" />,
	play: async () => {
		const field = await screen.findByRole("combobox", {}, { timeout: 5000 })
		await userEvent.type(field, "shop")
	},
}

/** Something typed finds the household's recipes and collections too. */
export const PaletteFindsRecipes: Story = {
	globals: DESKTOP,
	render: () => <DemoApp path="/plan" open="palette" />,
	play: async () => {
		const field = await screen.findByRole("combobox", {}, { timeout: 5000 })
		await userEvent.type(field, "soup")
		await screen.findAllByRole("option", { name: /soup/i })
	},
}

export const Shortcuts: Story = {
	globals: DESKTOP,
	render: () => <DemoApp path="/plan" open="shortcuts" />,
	play: () => seen(/shortcuts/i),
}

export const PlusOnDesktop: Story = {
	globals: DESKTOP,
	render: () => <DemoApp path="/library" open="plus" />,
	play: () => seen("Library"),
}

export const PlusOnPhone: Story = {
	globals: PHONE,
	render: () => <DemoApp path="/library" open="plus" />,
	play: () => seen("Library"),
}

export const AskPanel: Story = {
	globals: DESKTOP,
	render: () => <DemoApp path="/plan?ask=1" />,
	play: () => seen("Ask Buna", "complementary"),
}

/** On a phone the same link is the Chat room. */
export const AskOnPhone: Story = {
	globals: PHONE,
	render: () => <DemoApp path="/plan?ask=1" />,
	play: () => seen("Chat", "heading"),
}

/** Settings is a page over the rooms: no tabs, no +, and ‹ to leave. */
export const SettingsOnPhone: Story = {
	globals: PHONE,
	render: () => <DemoApp path="/settings" />,
	play: () => seen("Back to Plan", "link"),
}

export const Reconnecting: Story = {
	render: () => (
		<DemoParts arrange={(fake) => fake.setConnection("disconnected")}>
			<ReconnectPill />
		</DemoParts>
	),
	// The pill waits out a short grace first, so a blip shows nothing.
	play: () =>
		waitFor(() => expect(screen.getByText("Reconnecting…")).toBeVisible(), { timeout: 10_000 }),
}

/** A part that could not load, and a tab left open across an update. */
function Trouble({ updated }: { updated: boolean }) {
	useEffect(() => {
		if (updated) sayUpdated()
		else couldNotOpen(() => {})(new Error("gone"))
	}, [updated])
	return <LoadTrouble />
}
export const CouldNotOpen: Story = {
	render: () => (
		<DemoParts>
			<Trouble updated={false} />
		</DemoParts>
	),
	play: () =>
		waitFor(() =>
			expect(screen.getByText(LOAD_TROUBLE.other).closest("[role=alert]")).toBeVisible(),
		),
}
export const UpdatedWhileOpen: Story = {
	render: () => (
		<DemoParts>
			<Trouble updated />
		</DemoParts>
	),
	play: () =>
		waitFor(() =>
			expect(screen.getByText(LOAD_TROUBLE.updated).closest("[role=alert]")).toBeVisible(),
		),
}

export const Setup: Story = {
	render: () => <SetupScreen missing={["convexUrl", "convexSiteUrl"]} />,
}
export const BootFailed: Story = {
	render: () => <BootFailedScreen message="The server didn't answer." />,
}
export const RouteFailed: Story = { render: () => <RouteErrorScreen updated={false} /> }
export const RouteUpdated: Story = { render: () => <RouteErrorScreen updated /> }
export const NotFound: Story = {
	render: () => (
		<DemoParts>
			<NotFoundScreen />
		</DemoParts>
	),
}

/** One deep page's chrome with a long title and its own control. */
export const DeepPageFrame: Story = {
	render: () => (
		<DemoParts>
			<ScreenFrame
				title="Slow-cooked Sicilian aubergine and cherry tomato caponata"
				back={{ href: "/library", action: "go_library", label: "Library" }}
			>
				<p className="p-xl text-body text-label-primary">The page.</p>
			</ScreenFrame>
		</DemoParts>
	),
}

export const Keys: Story = {
	parameters: { layout: "padded" },
	render: () => (
		<DemoParts>
			<Gallery>
				<State name="Key caps">
					<div className="flex gap-lg">
						<Kbd shortcut="mod+k" />
						<Kbd shortcut="g p" />
						<Kbd shortcut="?" spoken />
					</div>
				</State>
				<State name="A link that runs a navigation action">
					<NavLink href="/shopping" action="go_shopping" className="underline">
						Shopping
					</NavLink>
				</State>
			</Gallery>
		</DemoParts>
	),
}
