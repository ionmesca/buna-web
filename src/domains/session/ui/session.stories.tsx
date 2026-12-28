// Requested migration review: both editions keep real screen markup, fake only at backend/auth.
import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { expect } from "storybook/test"
import { ActionsProvider, createRegistry, createRunner } from "@/actions"
import { BackendProvider, type BackendRuntime, realClock, type Session } from "@/backend"
import { createFakeBackend, fakeHandlers } from "@/backend/fake"
import { observeConnection } from "@/backend/query"
import { createScreenContext } from "@/context/screen-context"
import { seedHousehold } from "../../../../fixtures/household"
import {
	fakeAuthOver,
	INVITE_TOKEN,
	seedAccounts,
	seedInvite,
	sessionReadFakes,
} from "../../../../fixtures/household/session"
import { sessionActions } from "../index"
import { JoinScreen } from "./JoinScreen"
import { SignInScreen } from "./SignInScreen"

function AuthStory({
	edition,
	join = false,
	token = INVITE_TOKEN,
	returned,
}: {
	edition: "cloud" | "self_host"
	join?: boolean
	token?: string
	returned?: Session
}) {
	const [{ runtime, runner }] = useState(() => {
		const fake = createFakeBackend({ handlers: { ...fakeHandlers, ...sessionReadFakes } })
		const household = seedHousehold(fake.db)
		seedAccounts(fake.db, household)
		seedInvite(fake.db, household, { now: Date.now() })
		fake.db.insert("instance", { edition })
		const runtime: BackendRuntime = {
			mode: "fake",
			client: fake.client,
			auth: { ...fakeAuthOver(fake.db), ...(returned ? { getSnapshot: () => returned } : {}) },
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
			<ActionsProvider runner={runner}>
				{join ? <JoinScreen token={token} go={() => {}} /> : <SignInScreen go={() => {}} />}
			</ActionsProvider>
		</BackendProvider>
	)
}

const meta = {
	title: "Session/Hosted sign-in",
	parameters: { layout: "fullscreen" },
} satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

export const HostedSignIn: Story = {
	render: () => <AuthStory edition="cloud" />,
	play: async ({ canvas }) => {
		await expect(await canvas.findByRole("button", { name: "Continue with Apple" })).toBeVisible()
		await expect(await canvas.findByRole("button", { name: "Continue with Google" })).toBeVisible()
	},
}
/** The code is sent: only the code is left on the page. Half of it typed. */
export const HostedCode: Story = {
	render: () => <AuthStory edition="cloud" />,
	play: async ({ canvas, userEvent }) => {
		await userEvent.type(await canvas.findByLabelText("Email"), "ana@example.com{Enter}")
		await userEvent.type(await canvas.findByLabelText("Code"), "123")
		await expect(canvas.getByLabelText("Code")).toHaveValue("123")
		await expect(canvas.queryByRole("button", { name: "Continue with Google" })).toBeNull()
	},
}
export const HostedJoin: Story = {
	render: () => <AuthStory edition="cloud" join />,
	play: async ({ canvas }) => {
		await expect(await canvas.findByRole("button", { name: "Continue with Apple" })).toBeVisible()
		await expect(await canvas.findByRole("button", { name: "Continue with Google" })).toBeVisible()
	},
}
export const SelfHostSignIn: Story = {
	render: () => <AuthStory edition="self_host" />,
	play: async ({ canvas }) => {
		await expect(await canvas.findByText(/Forgot your password/)).toBeVisible()
	},
}
export const SelfHostJoin: Story = {
	render: () => <AuthStory edition="self_host" join />,
	play: async ({ canvas }) => {
		await expect(await canvas.findByLabelText("Your name")).toBeVisible()
	},
}

/** A link nobody made: the wilted basil says so. */
export const BrokenInvite: Story = {
	render: () => <AuthStory edition="cloud" join token="not-an-invite" />,
	play: async ({ canvas }) => {
		await expect(
			await canvas.findByRole("heading", { name: "This invite link doesn't work" }),
		).toBeVisible()
	},
}

export const HostedError: Story = {
	render: () => (
		<AuthStory edition="cloud" returned={{ status: "signedOut", socialReturn: "failed" }} />
	),
	play: async ({ canvas }) => {
		await expect(await canvas.findByRole("alert")).toHaveTextContent(
			"That sign-in didn't finish. Try again.",
		)
		await expect(await canvas.findByRole("button", { name: "Continue with Google" })).toBeEnabled()
	},
}
export const HostedVerifying: Story = {
	render: () => (
		<AuthStory edition="cloud" returned={{ status: "loading", socialReturn: "verifying" }} />
	),
	play: async ({ canvas }) => {
		await expect(await canvas.findByRole("button", { name: "Continue with Apple" })).toBeDisabled()
		await expect(await canvas.findByRole("button", { name: "Continue with Google" })).toBeDisabled()
		await expect(await canvas.findByRole("button", { name: "Email me a code" })).toBeDisabled()
	},
}
