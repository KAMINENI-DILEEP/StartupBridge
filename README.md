# StartupBridge

StartupBridge is a student-led, AI-assisted web platform supporting startup idea development, collaboration, evaluation and investor discovery.

## Project status

The December 2026 development snapshot is available as [StartupBridge_Source.zip](StartupBridge_Source.zip). The archive contains the frontend, backend, Java tests and database setup. Extract it before running the project. Individual source files are not yet tracked separately in this GitHub repository. It is intended for local development and evaluation; it has not been independently certified as production-ready. No real credentials, private account data, database contents or build artifacts are distributed.

## Features under development

- Student portal for ideas, team invitations, identity verification and collaboration.
- Structured AI-assisted idea assessment and readiness feedback.
- Entrepreneur and investor workflows for startup proposals, discovery and investment requests.
- Administrator review, platform management and support workflows.
- Messaging, account management and responsive web interfaces.

## Technology

Java 21, Spring Boot 3.5.5, Maven, Spring Security (session-based authentication), MySQL, HTML, CSS and JavaScript. AI features use configurable providers; see the backend configuration. The backend includes automated Java tests.

## Local setup

1. Install Java 21, Maven and MySQL.
2. Clone this repository, extract StartupBridge_Source.zip into a fresh directory, and start MySQL. The optional database setup is in `database/create-database.sql`.
3. Copy `backend/.env.example` to `backend/.env` and configure your local database. To bootstrap your first admin, set the admin email, password and mobile number locally. Provide your own AI provider credentials only if needed. Leave email disabled for local testing.
4. From the repository root, run:

   ```bash
   cd backend
   mvn spring-boot:run
   ```

5. Open http://localhost:8080/ in your browser. For a basic health check, open http://localhost:8080/actuator/health.

Run `mvn test` from `backend/` using a disposable development environment. The source was not executed as part of publication; verify setup and behavior before relying on it.

## Security

This is a development configuration. Do not expose it directly to the internet: review CSRF handling, secure cookies, database TLS, provider credentials, uploads and role-based access before production deployment. Never use actual student documents or personal data in public demos or issues. See [SECURITY.md](SECURITY.md).

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Bug reports and documentation suggestions are welcome.

## License

Original project code is distributed under the MIT License; third-party dependencies and assets remain subject to their respective terms. See [LICENSE](LICENSE).

Maintainer: [Kamineni Dileep](https://github.com/KAMINENI-DILEEP).
