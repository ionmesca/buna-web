// Agents: what has access to the household (live tokens, newest first, each with a ⋯ that disconnects it)
// and one button, "Connect an agent", which opens the panel beside it (ConnectPanel). A manual token, for a
// tool that cannot open a browser, is made from there too. Without Buna's assistant (a self-hosted Buna) the
// person's own agent connects with a key instead. Publishes the tokens' labels, so the confirm can name the
// one it is about.
import { useLayoutEffect, useRef, useState } from "react"
import { useRunAction } from "@/actions"
import { useAssistant } from "@/backend"
import { useScreenContext } from "@/context"
import { AdaptiveMenu } from "@/design-system/components/AdaptiveMenu"
import { AgentTile } from "@/design-system/components/AgentLogo"
import { EmptyState } from "@/design-system/components/EmptyState"
import { OnTheB } from "@/design-system/components/OnTheB"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import { useHousehold } from "@/domains/household"
import { agentAt } from "@/lib/agent-sites"
import { toNextStep } from "@/lib/focus-kept"
import { SETTINGS_CONTEXT_KEY } from "../actions/confirm-copy"
import type { KeySetup } from "../agent-setup"
import { type ConnectedToken, useMcpAddress, useTokens } from "../data"
import { ConnectPanel, type SideCard } from "./ConnectPanel"
import { Group, Row, TRAILING_ICON } from "./parts"
import { Loaded } from "./states"
import { TokenDialog, type TokenHousehold } from "./TokenDialog"

const day = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" })

function lastUsed(at: ConnectedToken["lastUsedAt"]) {
	if (!at) return "not used yet"
	const today = new Date(at).toDateString() === new Date().toDateString()
	return today ? "used today" : `used ${day.format(at)}`
}

/** Its name is what the app called itself, so a logo stands beside it only where its site is proven. One that
 *  runs on the person's own computer says so: there another program can pass for it. */
function TokenRow({ token }: { token: ConnectedToken }) {
	const revoke = useRunAction("revoke_token")
	const agent = agentAt(token.provenHost, token.onThisComputer)
	const access = token.access === "readonly" ? "Can only see" : "Can see and change"
	const about = [access, lastUsed(token.lastUsedAt), token.onThisComputer && "on your computer"]
	// Which token (its listed prefix) and whose access, so two "Home dashboard"s read apart.
	const which = [token.prefix ? `${token.prefix}…` : null, token.householdName]
		.filter(Boolean)
		.join(" · ")
	return (
		<Row
			leading={<AgentTile mark={agent?.mark} name={token.label} />}
			title={<span className="font-medium">{token.label}</span>}
			detail={about.filter(Boolean).join(" · ")}
			trailing={
				<AdaptiveMenu
					label={token.label}
					title={token.label}
					description={which || undefined}
					align="end"
					sections={[
						{
							rows: [
								{
									label: "Disconnect",
									icon: "signOut",
									destructive: true,
									onSelect: () => void revoke.run({ tokenId: token.id }),
								},
							],
						},
					]}
					trigger={
						<Button
							variant="quiet"
							size="icon"
							className={TRAILING_ICON}
							aria-label={`${token.label}${token.prefix ? `, ${token.prefix}…` : ""} options`}
						>
							<Icon name="more" size="md" />
						</Button>
					}
				/>
			}
		/>
	)
}

function useTokensInContext(tokens: ConnectedToken[]) {
	useScreenContext(SETTINGS_CONTEXT_KEY, "orient", {
		section: "agents",
		tokens: tokens.map((token) => ({
			tokenId: token.id,
			label: token.label,
			...(token.householdName ? { household: token.householdName } : {}),
			...(token.prefix ? { prefix: token.prefix } : {}),
		})),
	})
}

function Connected({ tokens, onConnect }: { tokens: ConnectedToken[]; onConnect?(): void }) {
	useTokensInContext(tokens)
	const connect = onConnect ? (
		<Button variant="affirmative" className="self-start" data-next-step onClick={onConnect}>
			Connect an agent
		</Button>
	) : null
	if (tokens.length === 0)
		return (
			<EmptyState
				picture={
					<OnTheB>
						<img
							src="/art/still-lifes/egg-cup.webp"
							alt=""
							className="h-auto w-44 max-w-none drop-shadow-[0_8px_12px_rgb(0_0_0/.12)]"
						/>
					</OnTheB>
				}
				title="No agents yet"
				action={connect}
			/>
		)
	return (
		<>
			<Group label="Connected">
				{tokens.map((token) => (
					<TokenRow key={token.id} token={token} />
				))}
			</Group>
			{connect}
		</>
	)
}

/** The agent that came in since the panel opened. */
function useArrival(tokens: ConnectedToken[] | null, open: boolean) {
	const [known, setKnown] = useState<ReadonlySet<string> | null>(null)
	if (!open && known) setKnown(null)
	if (open && !known && tokens) setKnown(new Set(tokens.map((token) => token.id)))
	return open && known ? tokens?.find((token) => !known.has(token.id)) : undefined
}

/** An agent's row goes with its disconnecting, and the focus in it: the next step has it then. */
function useFocusAfter(tokens: ConnectedToken[] | null) {
	const count = tokens?.length ?? 0
	const before = useRef(count)
	useLayoutEffect(() => {
		if (count < before.current) toNextStep()
		before.current = count
	}, [count])
}

export interface AgentsSectionProps {
	/** The panel, as the address has it: open on its list, on one agent's steps, or closed. */
	connect?: string
	/** To another step of it: `in` to one that leads on, `out` to one it was opened from. */
	onConnect(connect: string | undefined, way: "in" | "out"): void
	Card?: SideCard
}

/** The panel open on its list of agents (`?connect=new`). */
const LIST = "new"

export function AgentsSection({ connect, onConnect, Card }: AgentsSectionProps) {
	const tokens = useTokens()
	const url = useMcpAddress()
	const household = useHousehold()
	const current = household.status === "ready" ? household.data : null
	const rows = tokens.status === "ready" ? tokens.data : null
	const open = connect !== undefined
	const arrived = useArrival(rows, open)
	useFocusAfter(rows)
	const rests = rows?.length === 0
	// The card shows the agents by itself then: a button to them would open nothing.
	const resting = rests && Card !== undefined
	const keys = !useAssistant()
	const [creating, setCreating] = useState(false)
	// The household the token will open, fixed when the form opens: a switch in another tab while
	// it is open must not hand the token to a different household.
	const [forHousehold, setForHousehold] = useState<TokenHousehold | null>(null)
	const [setup, setSetup] = useState<KeySetup>()
	const create = (agent?: KeySetup) => {
		if (!current) return
		setForHousehold({ id: current.id, name: current.name })
		setSetup(agent)
		setCreating(true)
		// The form takes the panel's place, and what it makes is no agent that came in.
		if (open) onConnect(undefined, "out")
	}
	return (
		<>
			<Loaded value={tokens} label="Connected" lines={1}>
				{(list) => (
					<Connected tokens={list} onConnect={resting ? undefined : () => onConnect(LIST, "in")} />
				)}
			</Loaded>
			<ConnectPanel
				open={open}
				rests={rests}
				client={connect}
				arrived={arrived?.label}
				keys={keys}
				url={url}
				Card={Card}
				onPick={(client) => onConnect(client, "in")}
				onBack={() => onConnect(resting ? undefined : LIST, "out")}
				onClose={() => onConnect(undefined, "out")}
				onCreate={current ? create : undefined}
			/>
			{forHousehold ? (
				<TokenDialog
					household={forHousehold}
					setup={setup && { ...setup, url }}
					open={creating}
					onOpenChange={setCreating}
				/>
			) : null}
		</>
	)
}
