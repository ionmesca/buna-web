# Fake backend for speed, local backend for truth

Status: accepted, 2026-10-03

Domain tests run against an in-memory `FakeConvexClient` seeded with one fictional household. The same
contract scenarios (`tests/contract/<domain>.contract.ts`) also run against a local Convex backend
(127.0.0.1) before landing, so a fake that drifts from the real backend is caught. Journeys run only on
local backends, in two lanes: a pristine lane (a brand-new backend per spec, for the owner claim and
onboarding) and a seeded lane (one reset backend per run with the fictional household). Rejected: tests
against a shared or cloud deployment (shared state, real accounts, real model keys).
