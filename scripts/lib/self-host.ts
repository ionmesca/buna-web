// What setup and the catalog loader (self-host/INSTALL.md) share: which kind of backend this checkout
// points at, and how a failed Convex call reads.

/** A backend that `npx convex dev` runs on this computer. It lives as long as that command, which also
 *  pushes the functions, and the CLI refuses a second push beside it. */
export const runsHere = (deployment: string | undefined): boolean =>
	/^(local|anonymous):/.test(deployment ?? "")

/** The Convex command that pushes the functions; none where `npx convex dev` is running to do it. */
export function pushCommand(prod: boolean, deployment: string | undefined): string[] | undefined {
	if (prod) return ["deploy", "-y"]
	return runsHere(deployment) ? undefined : ["dev", "--once"]
}

/** Whether a Convex backend answers at `url`. */
export async function answers(url: string | undefined): Promise<boolean> {
	if (!url) return false
	try {
		return (await fetch(`${url}/version`, { signal: AbortSignal.timeout(5000) })).ok
	} catch {
		return false
	}
}

/** What the CLI said went wrong, without where in the code. */
export function reason(stderr: string): string {
	const message = /ConvexError: (\{.*\})/.exec(stderr)?.[1]
	const said = stderr
		.trim()
		.split("\n")
		.filter((line) => !/^\s+at /.test(line))
		.slice(-3)
		.join("\n")
	try {
		return (JSON.parse(message ?? "") as { message?: string }).message ?? said
	} catch {
		return said
	}
}
