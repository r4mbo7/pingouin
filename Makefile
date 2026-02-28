.PHONY: up down build logs test test-backend test-frontend test-e2e migrate migration init shell-backend shell-db

# First-time setup: build, start, init migrations, apply
init:
	docker compose up -d --build
	docker compose exec backend flask --app app db init
	docker compose exec backend flask --app app db migrate -m "initial schema"
	docker compose exec backend flask --app app db upgrade

up:
	docker compose up -d

down:
	docker compose down

build:
	docker compose build

logs:
	docker compose logs -f

# Run database migrations inside the backend container
migrate:
	docker compose exec backend flask --app app db upgrade

# Create a new migration
migration:
	docker compose exec backend flask --app app db migrate -m "$(MSG)"

# Backend unit tests (runs locally against test DB)
test-backend:
	cd backend && python3 -m pytest --tb=short -q

# Frontend unit tests
test-frontend:
	cd frontend && npm run test

build-frontend:
	cd frontend && npm run build

# Frontend coverage
test-frontend-coverage:
	cd frontend && npm run test:coverage

# E2E tests (requires running stack)
test-e2e:
	cd frontend && npm run test:e2e

# Run all tests
test: test-backend test-frontend

# Shell into backend container
shell-backend:
	docker compose exec backend bash

# Shell into postgres
shell-db:
	docker compose exec db psql -U pingouin pingouin
