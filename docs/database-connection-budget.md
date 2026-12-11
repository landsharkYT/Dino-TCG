# DinoTCG database connection budget

Status: application repair implemented and verified locally. Shared Pi configuration and production acceptance remain with PiWebDeployer.

## Incident evidence

The supplied PiWebDeployer handoff reports PostgreSQL `53300`, digest `3419266710`, during a post-save read. It reports a shared PostgreSQL 17 cluster with `max_connections=10` and three administrator-reserved slots, leaving seven ordinary slots. These are supplied production observations; this investigation did not inspect or change the Pi.

The former `src/db/client.ts` created a module-scoped Pool without limits. Installed node-postgres defaults were ten connections per Pool, ten seconds of idle retention, and no acquisition timeout. Separate runtime caches could construct separate pools. Neither a deployed pool count nor a connection leak was established by those observations alone.

Local reproduction confirmed the uncapped default and the absence of process-wide reuse. The installed Next.js guide also confirms that `revalidatePath` inside a Server Action can rerender the current page in the same response. A committed write followed by a failing read can therefore appear as a failed save. The digest alone never proves a particular write committed.

## Enforced application contract

`src/db/pool.ts` stores one Pool on Node's actual `node:process` object. Page and API module caches reuse that object. Each Drizzle wrapper uses the same Pool. A conflicting configuration within the same process fails explicitly and requires a restart.

| Setting | Default | Accepted values |
| --- | --- | --- |
| `DATABASE_POOL_MAX` | 2 connections | Integers 1 through 100 |
| `DATABASE_POOL_ACQUIRE_TIMEOUT_MS` | 5000 ms | Integers 1 through 60000 |
| `DATABASE_POOL_IDLE_TIMEOUT_MS` | 10000 ms | Integers 1 through 300000 |

Blank, zero, negative, fractional, or malformed declarations fail. These are runtime variables. Docker Compose forwards them and `.env.example` documents them. No database schema migration is needed for this repair.

The ceiling covers one main-thread Node process. Database use from worker threads is rejected, so additional threads cannot silently create extra pools under the same process declaration. Separate Node processes, production/candidate instances, builds, migration tools, and maintenance commands require separate allowances. This code does not impose a cluster-wide quota or budget another application's connections.

For one production process and one candidate process with the default configuration, the DinoTCG web-runtime allowance is **four connections** during overlap and **two** for production alone. PiWebDeployer must still account for other applications, startup/maintenance tools, administrator reservations, unmanaged workloads, and operational headroom. Increasing `DATABASE_POOL_MAX` changes this contract and requires recalculating that budget.

Connection acquisition queues at the configured maximum and times out after the configured wait. It does not expand the Pool. This is not a statement timeout or a deadline for an already-running transaction.

## Release and error handling

`src/db/client.ts` owns the checked-out connection around the entire transaction, including BEGIN. Installed Drizzle places BEGIN before its release finally block, so relying solely on that block leaves a failure path uncovered. The wrapper always releases its lease and destroys failed or non-idle transaction connections. It handles connection error events while the client is checked out. It does not replay transaction callbacks.

Idle-client errors are handled and logged with an event name, process/pool identifiers, and a database error code. Logs omit SQL, connection strings, passwords, and card contents.

Card creation, ordinary saves, status changes, and manual versions return confirmed mutation results without revalidating the active editor page. The form updates its heading, save confirmation, status, and returned version snapshots directly. Creation switches to the saved card URL while retaining the current component and undo history. Ordinary navigation still reads current database state. Header links do not prefetch database pages speculatively.

Acquisition failures preserve the draft and produce a busy message. Artwork-history protection runs before sending the card mutation; a failed preflight clearly says the card was not sent. If an ordinary save's response is lost or its outcome is uncertain, the editor preserves the draft, asks the designer to check the saved card, and never automatically retries the write. Receipt-backed bulk retries retain their existing separate semantics.

## Operational evidence

Connections use `application_name=dinotcg:<pid>:<pool UUID>`. A single `database_pool_created` event identifies the process and its configured maximum. The configured connection-string application name is overridden by this label.

`GET /api/editor/database` returns authenticated, uncached diagnostics: PID, pool UUID, configured maximum/timeouts, current total/idle/waiting counts, and the worker-thread restriction. Production uses `/dino-tcg/api/editor/database`. The route uses normal designer authentication and returns no connection credentials. It does not acquire a database connection itself, so it remains observable when the pool is saturated. The deployed Google gate remains unchanged.

Local production verification on 2026-11-29 observed **one pool** across page rendering, Server Actions, and API handlers, with a peak of **two connections**. Ten repeated saves succeeded alongside public reads, backup exports, and artwork leases. Both occupied connections caused bounded busy handling while preserving the unsaved draft. Releasing pressure allowed saving again. A deliberately discarded committed-save response caused no automatic replay. Navigation showed the saved card, versions updated immediately, idle connections drained, and subsequent requests recovered.

The runtime verification used `DATABASE_POOL_MAX=2`, a 1000 ms acquisition wait, and a 1500 ms idle timeout to shorten the test. Unit tests separately verify the production defaults of two connections, 5000 ms acquisition, and 10000 ms idle retention. Existing history/color/artwork/bulk regressions also passed against the production build under that two-connection ceiling.

## Repeatable local verification

Run unit tests with `pnpm test:editor`, then type checking, targeted lint, and `pnpm build`.

The pool test uses only its own local connections. It verifies independent module evaluation, actual backend counts, acquisition timeout, successful transactions, rollback, failed BEGIN, connection loss, client recovery, and idle drain:

```sh
DATABASE_POOL_MAX=2 DATABASE_POOL_ACQUIRE_TIMEOUT_MS=250 DATABASE_POOL_IDLE_TIMEOUT_MS=400 node --import tsx scripts/verify-database-pool.ts
```

Start the production build locally, then run the browser test:

```sh
DATABASE_POOL_MAX=2 DATABASE_POOL_ACQUIRE_TIMEOUT_MS=1000 DATABASE_POOL_IDLE_TIMEOUT_MS=1500 pnpm start --port 3107
node scripts/verify-database-runtime.mjs
```

Browser scripts require Playwright and Chrome. Set `PLAYWRIGHT_MODULE` and `CHROME_BIN` when needed. The runtime script defaults to `http://localhost:3107/dino-tcg`; `DINO_TEST_ORIGIN` can change the local origin. It creates temporary accounts/cards, uses a temporary local table lock to occupy both pool slots, rolls that lock back, and deletes its records. It refuses a non-local server or database. It never changes PostgreSQL server settings.

Existing browser workflows accept `DINO_TEST_ORIGIN` and `DINO_TEST_BASE_PATH` to run against either development or production locally. Use `/dino-tcg` for the production base path.

## PiWebDeployer handoff and remaining acceptance

1. Deploy this application repair using the agreed database-preserving workflow. No schema, account, artwork, or authentication change is needed for the pool repair.
2. Register the actual runtime process count and consumed configuration. At defaults, allow two connections per process and four for a one-production/one-candidate overlap. Do not infer enforcement from environment settings on an older build.
3. Calculate and separately review the shared PostgreSQL target from that demand, other consumers, reservations, maintenance demand, and memory evidence. Server changes and restart belong to PiWebDeployer.
4. Observe the owner's normal authenticated repeat-save session, both writes and page reads, matching `53300` errors, connection counts/recovery, and a controlled candidate overlap. Do not bypass the Google gate or automate destructive production actions.
5. Keep the incident open until shared configuration, deployed pool topology, and owner-driven production acceptance are verified. Local production-build evidence is not a measurement of the deployed Pi.

## Primary references

- [node-postgres Pool configuration and waiting behavior](https://node-postgres.com/apis/pool)
- [node-postgres sizing across service instances](https://node-postgres.com/guides/pool-sizing)
- [PostgreSQL 17 connection limits and reservations](https://www.postgresql.org/docs/17/runtime-config-connection.html)
- The installed Next.js 16.3 guide at `node_modules/next/dist/docs/01-app/02-guides/server-actions.md` documents implicit action rerenders.
