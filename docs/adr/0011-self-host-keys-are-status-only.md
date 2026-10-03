# Self-host keys UI shows status only

Status: accepted, 2026-10-03

Convex environment variables cannot be written from client-callable functions, and storing provider keys
in the database would add a new secret surface and change backend business logic. So the instance setup
screen shows, for the instance owner only, whether each key is set, with a copyable
`npx convex env set …` command; it never accepts or displays a key. Rejected for now: a "save and test"
key form.
