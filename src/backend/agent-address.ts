// Where an agent connects to this Buna (its MCP server).
import { runtimeConfig } from "./config"

/**
 * The backend's site URL plus /mcp. The hosted app gives the address that reads as Buna; a copy of this
 * app served anywhere else always names its own backend.
 */
export function mcpAddress(siteUrl: string, pageOrigin?: string): string {
	if (pageOrigin === "https://app.heybuna.com") return "https://mcp.heybuna.com/mcp"
	return `${siteUrl.replace(/\/+$/, "")}/mcp`
}

/** This app's own (a placeholder on the fake backend). */
export function agentAddress(): string {
	const config = runtimeConfig()
	return mcpAddress(
		config.status === "ready" ? config.convexSiteUrl : "https://api.example.org",
		window.location.origin,
	)
}
