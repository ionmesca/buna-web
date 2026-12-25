// Connected apps: what has access to the household (live tokens, newest first, each revocable),
// "Connect an agent" paste-first, and a manual token for tools that cannot open a browser.
// Publishes the tokens' labels, so the revoke confirm can name the one it is about.
import { useState } from "react"
import { useRunAction } from "@/actions"
import { useScreenContext } from "@/context"
import { IconButton } from "@/design-system/components/IconButton"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import { useHousehold } from "@/domains/household"
import { SETTINGS_CONTEXT_KEY } from "../actions/confirm-copy"
import { type ConnectedToken, useMcpAddress, useTokens } from "../data"
import { ConnectAgent } from "./ConnectAgent"
import { Group, Lede, ROW_CHEVRON, Row, TRAILING_ICON } from "./parts"
import { Loaded } from "./states"
import { TokenDialog, type TokenHousehold } from "./TokenDialog"

const day = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" })

function TokenRow({ token }: { token: ConnectedToken }) {
	const revoke = useRunAction("revoke_token")
	const access = token.access === "readonly" ? "Read-only" : "Full access"
	const used = token.lastUsedAt ? `used ${day.format(token.lastUsedAt)}` : "never used"
	// Which token (its listed prefix) and whose access, so two "Home dashboard"s read apart.
	const which = [token.prefix ? `${token.prefix}…` : null, token.householdName]
		.filter(Boolean)
		.join(" · ")
	return (
		<Row
			leading={<Icon name="key" size="md" className="text-label-secondary" />}
			title={token.label}
			detail={
				<>
					<span className="block">{`${access} · ${used}`}</span>
					{which ? <span className="block">{which}</span> : null}
				</>
			}
			trailing={
				<IconButton
					aria-label={`Revoke ${token.label}${token.prefix ? `, ${token.prefix}…` : ""}`}
					icon="close"
					register="content"
					className={TRAILING_ICON}
					onClick={() => void revoke.run({ tokenId: token.id })}
				/>
			}
		/>
	)
}

function Tokens({ tokens }: { tokens: ConnectedToken[] }) {
	useScreenContext(SETTINGS_CONTEXT_KEY, "orient", {
		section: "connected-apps",
		tokens: tokens.map((token) => ({
			tokenId: token.id,
			label: token.label,
			...(token.householdName ? { household: token.householdName } : {}),
			...(token.prefix ? { prefix: token.prefix } : {}),
		})),
	})
	if (tokens.length === 0)
		return (
			<Group label="Connected">
				<Row
					leading={<Icon name="apps" size="md" className="text-label-secondary" />}
					title="No apps connected"
					detail="Connect a CLI, dashboard, or external agent (MCP) to your household."
				/>
			</Group>
		)
	return (
		<Group label="Connected">
			{tokens.map((token) => (
				<TokenRow key={token.id} token={token} />
			))}
		</Group>
	)
}

export function ConnectedAppsSection() {
	const tokens = useTokens()
	const url = useMcpAddress()
	const household = useHousehold()
	const current = household.status === "ready" ? household.data : null
	const [creating, setCreating] = useState(false)
	// The household the token will open, fixed when the form opens: a switch in another tab while
	// it is open must not hand the token to a different household.
	const [forHousehold, setForHousehold] = useState<TokenHousehold | null>(null)
	return (
		<>
			<Lede>Apps and agents with access to your household.</Lede>
			<Loaded value={tokens} label="Connected" lines={2}>
				{(rows) => <Tokens tokens={rows} />}
			</Loaded>
			<Lede>Let your AI assistant use Buna. You approve access once in your browser.</Lede>
			<ConnectAgent url={url} />
			<Group label="Advanced" footer="Only for tools that cannot open a browser.">
				<Button
					variant="row"
					className="min-h-13 justify-start gap-md text-body"
					disabled={!current}
					onClick={() => {
						if (!current) return
						setForHousehold({ id: current.id, name: current.name })
						setCreating(true)
					}}
				>
					<Icon name="key" size="md" className="text-label-secondary" />
					<span className="flex-1">Create manual token</span>
					{ROW_CHEVRON}
				</Button>
			</Group>
			{forHousehold ? (
				<TokenDialog household={forHousehold} open={creating} onOpenChange={setCreating} />
			) : null}
		</>
	)
}
