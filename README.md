# DinoTCG

Current release: accounts and server-saved decks are deferred. Designer login and browser-saved decks remain active. See [deployment instructions](docs/deployment/accounts-deferred/README.md). No account migration or email setup is required.

DinoTCG is a card database, designer, and decklist builder for the Dinosaur TCG. The app stores card data in PostgreSQL and card art on local disk or in Cloudflare R2.

The [official rulebook](Official%20Dino%20TCG%20rules.md) defines the game terms and card text. The app does not run matches.

## Run locally

Requirements:

- Node.js 24 or newer
- pnpm 11.3
- PostgreSQL 17

For a new, empty database, start PostgreSQL with Docker and create the local environment file. Existing installations must follow the account migration guide before changing their schema:

```bash
docker compose up -d postgres
cp .env.example .env
pnpm install
pnpm db:push
pnpm db:seed
pnpm accounts:operator migrate reviewed --apply
# Configure account enrollment using docs/deployment/accounts/README.md.
# Legacy db:create-user is disabled; do not put passwords in shell arguments.
```

Start the development server:

```bash
./run.sh
```

Open <http://localhost:3000>. Startup does not change the database schema or reset accounts. Use `./run.sh stop` to stop a server started by the script. Use `./run.sh prod` to build and serve the production bundle locally.

Run the checks with:

```bash
pnpm lint
pnpm build
```

## Production with Docker

Copy `deploy/.env.production.example` to `.env`, set the database password and `AUTH_SECRET`, then start the app:

```bash
cp deploy/.env.production.example .env
docker compose -f docker-compose.prod.yml up -d --build
```

The app container starts the reviewed application without pushing schema, seeding data or resetting passwords. Complete the [account migration and enrollment procedure](docs/deployment/accounts/README.md) through PiWebDeployer before deploying this update.

## Project paths

- `src/app/` contains the Next.js routes and pages.
- `src/components/` contains the card, editor, builder, and shared UI components.
- `src/db/` contains the Drizzle schema, queries, actions, and seed data.
- `src/lib/` contains validation, card patterns, art storage, backups, and decklist helpers.
- `public/card-patterns/` contains the approved raster card backgrounds.
- `docs/` contains architecture decisions and art notes.

## Hosting under a URL prefix

Production builds and `pnpm start` serve DinoTCG at `/dino-tcg/`. Run `pnpm build`
after changing the prefix in `next.config.ts`; Next.js embeds it in browser
bundles. `pnpm dev` continues to serve at `/` for local development.

Next.js links, router navigation, and framework redirects use its built-in
prefix handling. Plain browser requests and image URLs use `withBasePath`.
Stored artwork URLs remain portable and are prefixed when rendered.

## Database connection budget

DinoTCG shares one pool across page and API runtimes in each main-thread Node process. Defaults are `DATABASE_POOL_MAX=2`, `DATABASE_POOL_ACQUIRE_TIMEOUT_MS=5000`, and `DATABASE_POOL_IDLE_TIMEOUT_MS=10000`. Invalid values fail explicitly. These limits preserve transaction behavior; they do not resize PostgreSQL or set statement timeouts.

Budget production and candidate processes separately. At defaults, one of each needs four web-runtime connections, plus separate allowances for other applications and maintenance. The authenticated `/dino-tcg/api/editor/database` endpoint exposes nonsensitive pool counts and limits. See [the connection-budget contract and verification steps](docs/database-connection-budget.md) before deployment.

### Individual accounts

Player accounts, private saved decks and owner administration use Better Auth. Registration remains closed until email delivery and initial owner setup are accepted. Existing installations require the reviewed account migration and one-time password resets. Follow [the account deployment procedure](docs/deployment/accounts/README.md); account data is separate from catalog JSON backups.
