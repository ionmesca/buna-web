# No model spend in tests

Status: accepted, 2026-10-03

Chat in unit tests uses a scripted transport; e2e chat and import use `scripts/fake-openai.ts`, a fake
model server bound to 127.0.0.1 that the local backend calls instead of a provider. Voice uses fake
transports and a fake voice backend. The e2e global setup refuses to run unless every provider key on
the local backend is a fake value and scheduled agent work is off. The backend's evals are never run from
this repo.
