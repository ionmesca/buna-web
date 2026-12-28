// The approval pages as a person meets them: an app Buna knows, one it doesn't, a request that can't
// be granted, and a tool's code. Real screens, fake only at backend and auth.
import type { Meta, StoryObj } from "@storybook/react-vite"
import { type ReactNode, useState } from "react"
import { expect } from "storybook/test"
import { ActionsProvider, createRegistry, createRunner } from "@/actions"
import { BackendProvider, type BackendRuntime, realClock } from "@/backend"
import { createFakeBackend, fakeHandlers } from "@/backend/fake"
import { observeConnection } from "@/backend/query"
import { createScreenContext } from "@/context/screen-context"
import { HOUSEHOLD, seedHousehold } from "../../../../fixtures/household"
import {
	DEVICE_CODE,
	fakeAuthOver,
	seedAccounts,
	seedDeviceCode,
	sessionReadFakes,
} from "../../../../fixtures/household/session"
import { sessionActions } from "../index"
import { ApproveAppScreen } from "./ApproveAppScreen"
import { ApproveDeviceScreen } from "./ApproveDeviceScreen"

const FOOD =
	"calendar:write shopping:write pantry:write recipes:write collections:write activity:write household:write conversations:read offline_access"
const from = (client: string, redirect: string, scope = FOOD) => ({
	client_id: client,
	redirect_uri: redirect,
	response_type: "code",
	state: "story",
	code_challenge: "challenge",
	code_challenge_method: "S256",
	resource: "https://heybuna.com/mcp",
	scope,
})
const nowhere = () => {}

function SignedIn({ children }: { children: ReactNode }) {
	const [{ runtime, runner }] = useState(() => {
		const fake = createFakeBackend({ handlers: { ...fakeHandlers, ...sessionReadFakes } })
		const household = seedHousehold(fake.db)
		seedAccounts(fake.db, household)
		seedDeviceCode(fake.db, Date.now())
		const { name, email } = HOUSEHOLD.members[0]
		const session = { status: "signedIn", user: { id: "ana", name, email } } as const
		const runtime: BackendRuntime = {
			mode: "fake",
			client: fake.client,
			auth: { ...fakeAuthOver(fake.db), getSnapshot: () => session },
			chat: {} as BackendRuntime["chat"],
			clock: realClock,
			connection: observeConnection(fake.client, { clock: realClock }),
			appOrigins: [],
		}
		const runner = createRunner({
			registry: createRegistry([...sessionActions]),
			client: fake.client,
			screen: createScreenContext(),
		})
		return { runtime, runner }
	})
	return (
		<BackendProvider runtime={runtime}>
			<ActionsProvider runner={runner}>{children}</ActionsProvider>
		</BackendProvider>
	)
}

const asking = (request: Record<string, unknown>) => (
	<SignedIn>
		<ApproveAppScreen search={request} go={nowhere} leave={nowhere} />
	</SignedIn>
)
const CHATGPT = from("https://chatgpt.com/oauth/x.json", "https://chatgpt.com/connector/oauth/abc")
const CLAUDE = from("https://claude.ai/oauth/x.json", "https://claude.ai/api/mcp/auth_callback")
const UNKNOWN = from("Meal Helper", "https://meals.example/callback", "calendar:read")
const BROKEN = { client_id: "Meal Helper" }

const meta = {
	title: "Session/Approval",
	parameters: { layout: "fullscreen" },
} satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

const heading = (name: string): NonNullable<Story["play"]> => {
	return async ({ canvas }) => {
		await expect(await canvas.findByRole("heading", { name })).toBeVisible()
	}
}

export const ChatGPT: Story = {
	render: () => asking(CHATGPT),
	play: heading("Let ChatGPT use your Buna?"),
}
export const Claude: Story = {
	render: () => asking(CLAUDE),
	play: heading("Let Claude use your Buna?"),
}
export const UnknownApp: Story = {
	render: () => asking(UNKNOWN),
	play: heading("Let this app use your Buna?"),
}
export const Refused: Story = {
	render: () => asking(BROKEN),
	play: heading("Buna couldn't check this app"),
}
export const Device: Story = {
	render: () => (
		<SignedIn>
			<ApproveDeviceScreen code={DEVICE_CODE} go={nowhere} />
		</SignedIn>
	),
	play: async ({ canvas }) => {
		await expect(await canvas.findByText(/^Request from buna-cli\./)).toBeVisible()
	},
}
