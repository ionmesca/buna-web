// Kept pages: a list that is left and come back to has every page it had, in its first draw, for as long
// as they are held; the next account on the same device never sees them.
import { useState } from "react"
import { expect, test } from "vitest"
import { page } from "vitest/browser"
import { render } from "vitest-browser-react"
import {
	api,
	BackendProvider,
	type BackendRuntime,
	KEPT_READS_HOLD_MS,
	type PagedSpec,
	useKeptPages,
	useSession,
} from "."
import { createFakeBackend, createFakeClock, createScriptedChat } from "./fake"
import { createFakeAuth } from "./fake/fakeAuth"
import { observeConnection } from "./query"

const names: PagedSpec<string> = {
	ref: api.activityEvents.list,
	args: (cursor) => (cursor ? { cursor } : {}),
	page: (raw) => raw as { items: string[]; cursor: string | null },
	id: (name) => name,
}

/** What the list drew, in order. */
let drew: string[] = []

function Names() {
	const pages = useKeptPages(names)
	const shown = pages.status === "ready" ? pages.items.join(" ") : pages.status
	drew.push(shown)
	return (
		<>
			<p>Names: {shown}</p>
			<button type="button" onClick={pages.loadMore}>
				Load more
			</button>
		</>
	)
}

function App() {
	const [open, setOpen] = useState(true)
	const { status } = useSession()
	return (
		<>
			<button type="button" onClick={() => setOpen(!open)}>
				{open ? "Leave" : "Come back"}
			</button>
			{open && status === "signedIn" ? <Names /> : null}
		</>
	)
}

/** Whether the backend answers with an error. */
let failing = false

function mount() {
	drew = []
	const clock = createFakeClock()
	const fake = createFakeBackend({
		handlers: {
			"activityEvents:list": (_, { cursor }: { cursor?: string }) => {
				if (failing) throw new Error("no answer")
				return cursor ? { items: ["Limes"], cursor: null } : { items: ["Rice"], cursor: "2" }
			},
		},
	})
	const auth = createFakeAuth({
		users: [
			{ email: "ana@example.com", password: "a", name: "Ana" },
			{ email: "chris@example.com", password: "c", name: "Chris" },
		],
		signedInAs: "ana@example.com",
	})
	const runtime: BackendRuntime = {
		...{ mode: "fake", client: fake.client, auth, clock, appOrigins: [] },
		chat: createScriptedChat(() => {
			throw new Error("no chat here")
		}),
		connection: observeConnection(fake.client, { clock }),
	}
	render(
		<BackendProvider runtime={runtime}>
			<App />
		</BackendProvider>,
	)
	return { auth, clock }
}

const press = (name: string) => page.getByRole("button", { name }).click()
async function bothPages() {
	await expect.element(page.getByText("Names: Rice")).toBeVisible()
	await press("Load more")
	await expect.element(page.getByText("Names: Rice Limes")).toBeVisible()
}

test("back within the hold, every page is there in the first draw", async () => {
	const { clock } = mount()
	await bothPages()
	await press("Leave")
	clock.advance(KEPT_READS_HOLD_MS - 1000)
	drew = []
	await press("Come back")
	await expect.element(page.getByText("Names: Rice Limes")).toBeVisible()
	expect(new Set(drew)).toEqual(new Set(["Rice Limes"]))
})

test("once the hold has run out, the list starts over", async () => {
	const { clock } = mount()
	await bothPages()
	await press("Leave")
	clock.advance(KEPT_READS_HOLD_MS)
	drew = []
	await press("Come back")
	await expect.element(page.getByText("Names: Rice")).toBeVisible()
	expect(drew).not.toContain("Rice Limes")
})

test("the next account starts with nothing of the last one's", async () => {
	const { auth } = mount()
	await bothPages()
	await auth.signOut()
	await expect.element(page.getByText(/^Names/)).not.toBeInTheDocument()
	drew = []
	await auth.signInEmail({ email: "chris@example.com", password: "c" })
	await expect.element(page.getByText("Names: Rice")).toBeVisible()
	expect(drew).not.toContain("Rice Limes")
})

test("a list that could not be read asks again on the next visit", async () => {
	failing = true
	mount()
	await expect.element(page.getByText("Names: error")).toBeVisible()
	failing = false
	await press("Leave")
	await press("Come back")
	await expect.element(page.getByText("Names: Rice")).toBeVisible()
})
