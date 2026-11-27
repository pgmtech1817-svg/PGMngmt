PG Management - Fullstack (React + Spring Boot)

Overview
This workspace contains a Spring Boot (Java 17, Maven) backend under backend-java and a React frontend under frontend.
The original Node.js backend was removed per request.

Prerequisites
- Java 17
- Maven
- Node.js (16+), npm
- PostgreSQL

Database
Centralized SQL and environment configuration

- A single place holds the SQL initialization scripts for local MySQL databases used in development:
  - ./database/mysql/init/01-auth-db.sql  (auth-service schema)
  - ./database/mysql/init/02-pg-db.sql    (pg-service schema)
  - ./database/schema-all.sql             (master schema combining all service schemas)

- docker-compose.dev.yml mounts ./database/mysql/init into MySQL containers, so the SQL files are executed automatically on first container startup.

How to change the SQL
1. Edit the per-service SQL files in ./database/mysql/init (recommended). Each service's SQL is named with a numeric prefix so order is predictable (01-, 02-, ...).
2. If your environment requires a single script, edit ./database/schema-all.sql instead. This file is the concatenation of the per-service scripts.
3. After changing SQL, local Docker containers will not re-run initialization unless the database volume is recreated. To apply changes locally:
   - docker compose -f docker-compose.dev.yml down -v
   - docker compose -f docker-compose.dev.yml up --build
   This recreates the DB containers and runs the init SQL files again.

Environment-specific DB URLs and easy overrides

- Use the top-level .env file to control DB connection strings and credentials for each environment. Example variables are in .env.example. docker-compose reads those values (via env_file) for local development.

- For deployment (UAT/SIT/NFT/PREPROD/PROD), set each service's SPRING_DATASOURCE_URL, SPRING_DATASOURCE_USERNAME, and SPRING_DATASOURCE_PASSWORD using your deployment platform's secret manager (Kubernetes Secrets, cloud secret manager, or GitHub Actions secrets). The service property files already reference environment variables for non-dev profiles.

Recommended production approach (migrations)
- For production environments, use a migration tool such as Flyway or Liquibase instead of running raw SQL files. Migrations provide versioning, rollbacks, and repeatable deployments.
- I can add Flyway to each service (as a Maven dependency and configuration) so that migrations in src/main/resources/db/migration are applied at startup.

Quick local commands
- Recreate DBs with new SQL:
  docker compose -f docker-compose.dev.yml down -v
  docker compose -f docker-compose.dev.yml up --build

- Check DB init files:
  ls -la database/mysql/init
  cat database/schema-all.sql

If you'd like, I can:
- Add Flyway migrations to auth-service and pg-service and convert the SQL files into V1__*.sql migration files.
- Add a CI step to apply migrations during deployment using Flyway CLI.
- Generate seed data scripts to create an initial admin user and sample customers/tickets.

Notes
- CORS is enabled for http://localhost:3000 in the backend for development.
- JWT token is stored in localStorage by the frontend after login.
- Ensure the backend has at least one user in users table to log in, or implement registration flow.

Files of interest
- backend-java/: Spring Boot backend
  - src/main/resources/sql/schema.sql
  - src/main/java/com/supportportal/* — controllers, models, security
- frontend/: React app (Login, Dashboard, Customers, Tickets)

If you want, next steps I can do for you:
- Add Dockerfiles and docker-compose for dev
- Add Flyway migrations for database
- Seed scripts to create an initial admin user
- Expand frontend UI with better styling and validation

## Product Overview

PG Management and Occupant Application is a full-stack platform for managing paying guest properties, occupants, rooms, beds, rent payments, and operational communication.

The current repository provides the core React frontend, authentication service, PG/customer/ticket service, local MySQL development environment, monitoring configuration, and CI build workflow. The capabilities below describe the product target and planned expansion of the platform.

## Product Modules

### PG Owner

- Owner registration and login
- PG onboarding with location, amenities, sharing details, rent range, security deposit, rules, and conditions
- Secure upload and management of PG images
- Public PG listing with image carousel
- Dashboard for occupants, vacant beds, rent collection, and payment status
- Occupant onboarding and management
- Equipment assignment and emergency contact tracking

### Occupant

- Occupant registration and login
- PG, room, and accommodation details
- Rent payment using a QR code or payment gateway
- Payment history and receipt access
- Entry and exit date tracking
- Profile, password, emergency contact, and equipment details

### Payments and Billing

- Monthly rent invoice generation
- Payment states: `PAID`, `PENDING`, and `OVERDUE`
- QR code delivery by email
- Rent receipt generation
- Owner notification after successful payment

### Notifications

Planned notification events include:

- Occupant onboarding
- Rent invoice generation
- Payment confirmation
- QR code delivery with email support

## System Architecture

```text
Owner / Occupant Web or Mobile App
    |
    | REST API with JWT authentication
    v
  Spring Boot Services
    |
    +--> MySQL or PostgreSQL
    +--> Cloud object storage for images and documents
    +--> Email and payment integrations
```

## Technology Stack

### Backend

- Java 17
- Spring Boot
- Spring Security and JWT
- Spring Data JPA and Hibernate
- REST APIs
- Maven

### Frontend

- React
- React Router
- Leaflet and React Leaflet for map functionality
- Nginx for containerized production serving

### Infrastructure and Integrations

- MySQL for local development; PostgreSQL or MySQL for deployed environments
- Docker Compose
- Prometheus and Grafana monitoring
- Google Maps or equivalent mapping integration
- Razorpay, Stripe, or another payment gateway
- SMTP email service
- AWS S3 or equivalent object storage

## Security Model

- JWT-based authentication
- Role-based authorization for `OWNER`, `OCCUPANT`, and `ADMIN`
- BCrypt password hashing
- Environment-managed database credentials and JWT secrets
- Secure storage for images and documents
- Restricted actuator and monitoring endpoints in production
- Sensitive occupant data access limited by role and ownership

## Target Domain Entities

- Owner
- PG
- PGImage
- Amenity
- Room
- Bed
- Occupant
- Equipment
- Payment
- PaymentHistory
- EmergencyContact

## User Flow

1. An owner registers and creates a PG listing.
2. The listing is reviewed and made available to occupants.
3. The owner creates or onboards occupant records.
4. The occupant receives accommodation and rent information.
5. Monthly rent and payment instructions are generated.
6. The occupant pays rent and receives a receipt.
7. Payment status is reflected in the owner dashboard.

## Roadmap

- Admin approval workflow for PG listings
- Room, bed, and occupancy management
- Maintenance request module
- Payment gateway integration and automated reconciliation
- Email and push notifications
- Analytics dashboard
- Identity document verification
- Multi-language support
- Flyway or Liquibase database migrations

## Contributing

1. Fork the repository.
2. Create a feature branch.
3. Make focused changes and add tests where applicable.
4. Run the frontend and backend builds locally.
5. Commit the changes with a descriptive message.
6. Open a pull request with a clear summary and validation details.

## License

This project is licensed under the MIT License.

## Support

For questions, bug reports, or enhancement requests, open an issue in the repository with reproduction steps and relevant logs.

## Discovery Implementation Status

The PG discovery slice now supports the following fields and behaviors:

- Approved-only location search
- PG description and address
- Rating and review count
- Total and available beds
- Single-bed, double-sharing, and shared-room monthly rates
- Facilities and image references
- PG detail retrieval by ID

The local seed data contains approved sample PGs so the development map can be tested immediately. Image values are currently references; production image upload must use private object storage and signed URLs rather than public user-supplied links.

## Production Integrations Required

The following capabilities require provider credentials and a dedicated implementation before production release:

- OTP: SMS provider, OTP expiry, retry limits, and account verification
- Payments: Razorpay or Stripe keys, webhook signing secret, idempotency keys, refunds, and reconciliation
- Email: SMTP or transactional email provider for invoices and payment confirmations
- Documents: encrypted object storage for Aadhaar and licenses with strict role-based access
- Administration: admin role, approval queue, audit trail, and owner verification workflow
- Billing: server-side lifetime search quota and owner usage ledger; never trust a browser counter

Recommended billing contract:

- Give each authenticated user five lifetime free discovery searches.
- After the free quota, create a server-side payment order for the configured search fee.
- Count a paid search only after a verified payment webhook succeeds.
- Store every quota debit and payment event in an immutable ledger.
- Keep Aadhaar numbers encrypted or tokenized and exclude them from normal API responses and logs.

Example production environment variables:

```text
PAYMENT_PROVIDER=razorpay
PAYMENT_KEY_ID=
PAYMENT_KEY_SECRET=
PAYMENT_WEBHOOK_SECRET=
OTP_PROVIDER=
OTP_PROVIDER_API_KEY=
MAIL_HOST=
MAIL_USERNAME=
MAIL_PASSWORD=
OBJECT_STORAGE_BUCKET=
OBJECT_STORAGE_ACCESS_KEY=
OBJECT_STORAGE_SECRET_KEY=
```

## Kafka Event Foundation

All six backend services include Spring Kafka and share the following development settings:

```text
KAFKA_ENABLED=false
KAFKA_BOOTSTRAP_SERVERS=localhost:9092
KAFKA_USER_EVENTS_TOPIC=user-events
KAFKA_PG_EVENTS_TOPIC=pg-events
```

When Kafka is available, set `KAFKA_ENABLED=true`. The current event flow is:

- `auth-service` publishes `UserRegisteredEvent` after a user is persisted.
- `pg-service` publishes `PgCreatedEvent` after a PG is persisted.
- `notification-service` consumes both topics using the `notification-service` consumer group.

Events contain an `eventId`, `eventType`, `occurredAt`, and domain payload. Publishing is disabled by default in local development so the existing services still start without a broker. Before production, add an outbox table and retry/dead-letter policy so database writes and event publication are atomic and recoverable.

## Enterprise Specification Coverage

The attached enterprise specification is the target architecture. The current repository is being migrated incrementally and should not be treated as production-complete yet.

| Capability | Current state |
| --- | --- |
| Auth signup/login, BCrypt passwords, owner pending status | Implemented |
| Kafka dependencies, auth/PG publishers, service consumers | Foundation implemented; business consumers still pending |
| PG location search, ratings, facilities, images, bed pricing | Implemented in the current PG service |
| PostgreSQL database-per-service topology | Not migrated; current runtime uses MySQL for auth and PG |
| OTP verification and JWT revocation | Not implemented |
| Owner license/Aadhaar KYC and admin approval | Not implemented |
| Rooms, individual beds, leases, join requests, move-in/out | Not implemented |
| ₹500 activation fee, ₹20 contact pack, rent invoices and webhooks | Not implemented |
| Maintenance SLA, food/menu/meal skip, visitors/curfew, utilities | Not implemented |
| Email/SMS/WhatsApp provider delivery | Not implemented; notification service currently logs Kafka events |
| PostgreSQL migrations, OpenBao, TLS, gateway, CI/CD promotion | Not implemented |

## Runtime Flow

The currently executable flow is:

1. A user submits `POST /api/auth/signup`.
2. `auth-service` validates the request, hashes the password with BCrypt, and stores the account.
3. Occupants become `ACTIVE`; owners become `PENDING_APPROVAL` and cannot log in until an approval workflow exists.
4. `auth-service` publishes `UserRegisteredEvent` when `KAFKA_ENABLED=true`.
5. `notification-service`, `occupant-service`, `payment-service`, and `scheduler-service` consume the event using separate consumer groups.
6. An approved PG can be created through `POST /api/pgs`; `pg-service` stores its discovery fields and publishes `PgCreatedEvent` when Kafka is enabled.
7. Public map search calls `GET /api/pgs/search?lat=...&lng=...&radiusKm=...` and returns approved PGs with rating, facilities, image references, bed counts, and rates.
8. The frontend displays those results and the selected PG detail panel.

The target enterprise flow is intentionally not enabled until its missing provider-backed steps are implemented:

```text
Signup -> OTP verification -> Owner KYC -> Admin approval
       -> ₹500 activation payment -> Owner ACTIVE
       -> PG/room/bed onboarding -> PG approved and searchable
       -> Occupant contact unlock/payment -> Join request
       -> Owner bed allotment -> Lease + rent invoice/UPI
       -> Payment webhook -> Kafka event -> owner/occupant notification
       -> Move-out -> bed available -> scheduled retention purge
```

Do not enable production billing, Aadhaar processing, or OTP claims by adding frontend flags. Those flows must be server-side, provider-verified, auditable, and backed by encrypted storage and idempotent webhooks.

## Implemented Service APIs

The current development stack exposes these functional endpoints:

| Service | Port | Endpoints |
| --- | ---: | --- |
| Auth | 4000 | `POST /api/auth/signup`, `POST /api/auth/login`, `POST /api/auth/otp/request`, `POST /api/auth/otp/verify` |
| PG inventory | 4001 | `POST /api/pgs`, `GET /api/pgs/{id}`, `GET /api/pgs/search`, customer and ticket APIs |
| Occupant | 4002 | `POST /api/occupants/join-requests`, `GET /api/occupants/join-requests/{id}`, decision endpoint |
| Payment | 4003 | `POST /api/payments/invoices`, `GET /api/payments/invoices/{id}`, webhook endpoint |
| Notification | 4004 | `POST /api/notifications`, `GET /api/notifications` |
| Scheduler | 4005 | `GET /api/scheduler/jobs`, `POST /api/scheduler/jobs/{jobName}/run` |

The occupant, payment, notification, and scheduler APIs are functional development contracts with validation and status transitions. Their data is currently held in process memory; replace those stores with their PostgreSQL database-per-service repositories before production.

## Local Service Flow

Start MySQL for the existing auth and PG persistence, then run the services from separate terminals:

```powershell
cd D:\PGMngmt\support-portal
.\scripts\run-all-local.ps1 -MySqlPassword "YOUR_MYSQL_PASSWORD"
```

The script starts MySQL if needed, creates all service databases (`auth_db`, `pg_db`, `kyc_db`, `occupant_db`, `payment_db`, `discovery_db`, `maintenance_db`, `food_db`, `notification_db`, and `scheduler_db`), applies the checked-in schemas and PG seed data, then starts all six Spring Boot services and the React development server. Open `http://localhost:3000`.

If MySQL uses another account or port:

```powershell
.\scripts\run-all-local.ps1 -MySqlUser "root" -MySqlPassword "YOUR_MYSQL_PASSWORD" -MySqlPort 3306
```

For local OTP testing only, enable the development response code:

```powershell
$env:OTP_EXPOSE_DEV_CODE="true"
.\scripts\run-all-local.ps1 -MySqlPassword "YOUR_MYSQL_PASSWORD" -ExposeDevOtp
```

Never enable `OTP_EXPOSE_DEV_CODE` outside local development. In a real environment, the generated code must be delivered by an SMS or email provider and never returned by the API.

To send OTP codes by email, configure SMTP when launching auth-service:

```powershell
.\scripts\run-all-local.ps1 `
  -MySqlPassword "root" `
  -MailHost "smtp.gmail.com" `
  -MailPort 587 `
  -MailUsername "your@gmail.com" `
  -MailPassword "YOUR_GMAIL_APP_PASSWORD" `
  -MailFrom "your@gmail.com"
```

For Gmail, use an App Password, not your normal account password. Without SMTP configuration, the OTP is stored but cannot arrive in an inbox; use `-Mail...` options or enable `OTP_EXPOSE_DEV_CODE=true` for local-only testing.

Build everything without starting it:

```powershell
cd D:\PGMngmt\support-portal
Set-Location .\frontend
npm ci
npm run build
Set-Location ..\backend-services
Get-ChildItem -Directory | ForEach-Object {
  if (Test-Path "$($_.FullName)\pom.xml") {
    Push-Location $_.FullName
    mvn clean package -DskipTests
    Pop-Location
  }
}
```

## CI/CD and environment promotion

The GitHub Actions workflow is `.github/workflows/ci-cd.yml`. The current integration branch is `add-map-search-and-db-init`.

- Pull requests to that branch test and build all six Java services, archive each JAR for 30 days, and build the frontend.
- Merging to that branch publishes Docker images tagged with the full commit SHA, then deploys the same tag to UAT, SIT, and preprod in order.
- Manual workflow dispatch can deploy an existing, published image SHA to UAT, SIT, preprod, or prod. Configure required reviewers on the GitHub `prod` environment to require approval before production deploys.
- Maven `verify` runs any available backend tests. The workflow reports that frontend tests are skipped when no frontend test files exist.

Add these repository secrets in **Settings > Secrets and variables > Actions**:

- `DOCKERHUB_USERNAME`
- `DOCKERHUB_TOKEN` — a Docker Hub token with permission to push the application images

Create GitHub Environments named `uat`, `sit`, `preprod`, and `prod`. Add the deployment secrets below to each environment. Set required reviewers on `prod`:

- `DEPLOY_HOST`
- `DEPLOY_USER`
- `DEPLOY_SSH_KEY`
- `DEPLOY_KNOWN_HOSTS` — verified SSH host-key entries
- `DOCKERHUB_PULL_TOKEN` — a read-only Docker Hub token
- `DEPLOY_SSH_PORT` only when the host does not use port 22

Each host must have `/opt/support-portal/docker-compose.yml` and its runtime `.env` file. The Compose file must use the supplied SHA tag for all seven images, for example `image: ${DOCKERHUB_USERNAME}/auth-service:${IMAGE_TAG}`. For manual promotion, choose a full commit SHA whose images were successfully published to Docker Hub by a push to `add-map-search-and-db-init`. Keep database and application credentials in the host's `.env`, not in the repository.

Set `JWT_SECRET` to a secret of at least 32 UTF-8 bytes in each deployed environment. The value in `.env.dev` is only a local development placeholder; never reuse it in UAT, SIT, preprod, or production. Rotating the JWT secret invalidates existing login tokens, so users must sign in again.

Build and test local development JARs from PowerShell:

```powershell
Set-Location D:\PGMngmt\support-portal
.\scripts\build-all-jars.ps1
```

The JARs are written to each service's `backend-services\<service>\target` directory.
