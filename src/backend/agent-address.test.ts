import { expect, test } from "vitest"
import { mcpAddress } from "./agent-address"

test("the MCP address is the backend site's /mcp", () => {
	expect(mcpAddress("https://api.example.org")).toBe("https://api.example.org/mcp")
	expect(mcpAddress("http://127.0.0.1:3211/")).toBe("http://127.0.0.1:3211/mcp")
	expect(mcpAddress("https://api.example.org", "https://buna.example.org")).toBe(
		"https://api.example.org/mcp",
	)
})

test("the hosted app gives Buna's own address", () => {
	expect(mcpAddress("https://api.example.org", "https://app.heybuna.com")).toBe(
		"https://mcp.heybuna.com/mcp",
	)
})
