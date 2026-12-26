# Ores Tech Developer Suite

Audit agent costs, diagnose retries, inspect CI failures and select tests with 10 local tools. Runs over stdio with Node 22.15+ and no dependencies or API keys.

## Installation

Install ores-efficiency.mcpb from Releases in a compatible desktop client, or clone this repository and run node test.mjs. Configure an MCP stdio server with command node and the absolute path to server.mjs as the only argument. Restart the client, list tools and try failure_trace with the sample in examples.json.

## Tools

- **cost_audit** — rates in USD per million for disjoint input,cached,write,output. Tasks contain id,success,extraUSD,calls with those four counts.
- **run_guard** — Advise on consecutive failures. Each event needs action,state,result strings and failed boolean.
- **failure_trace** — Locate common error markers and group exact repeated log lines. No root cause inference.
- **task_verify** — Match required IDs to evidence with id, revision, ref and pass boolean. Caller verifies evidence authenticity.
- **test_select** — Map graph modules to dependencies and test names to covered modules. Release always selects full suite.
- **impact_scope** — Reverse dependency closure. Graph maps all modules to their dependencies.
- **cache_audit** — Supply chronological requests with prefixId, total input and cached token counts.
- **execution_memory** — Compare caller-maintained ID to version maps. Set hasBaseline false after context loss.
- **context_select** — Greedy selection by score per token. Items need id, tokens, score and required boolean.
- **route_optimize** — Compare expected USD per success. Supply id,cost,success,retryCost,retrySuccess conditional on first failure.

Use sanitized inputs. Your client may send data to its model provider. These tools provide estimates and recommendations. They do not enforce spending caps or run CI. Keep full release tests enabled.
