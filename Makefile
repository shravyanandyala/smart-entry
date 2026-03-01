# Smart Door Buzzer System
# Requires: MIGRATION_SECRET env var for migration commands

LOCAL_URL  = http://localhost:3000
PROD_URL   = https://1180-jackson.vercel.app

.PHONY: install dev build fix \
        migrate migrate-prod \
        reset reset-prod \
        drop drop-prod \
        push-keys

# ── Dev ──────────────────────────────────────────────

install:
	npm install

dev:
	npm run dev

build:
	npm run build

fix:
	npm run lint -- --fix

# ── Local migrations ─────────────────────────────────

migrate:
	@if [ -z "$$MIGRATION_SECRET" ]; then echo "Error: MIGRATION_SECRET is not set"; exit 1; fi
	curl -s -X POST "$(LOCAL_URL)/api/migrate" \
		-H "Authorization: Bearer $$MIGRATION_SECRET" | cat

reset:
	@if [ -z "$$MIGRATION_SECRET" ]; then echo "Error: MIGRATION_SECRET is not set"; exit 1; fi
	@echo "This will DELETE ALL LOCAL DATA. Schema will be preserved."
	@read -p "Are you sure? (y/N) " confirm && [ "$$confirm" = "y" ] || exit 1
	curl -s -X POST "$(LOCAL_URL)/api/migrate/reset" \
		-H "Authorization: Bearer $$MIGRATION_SECRET" | cat

drop:
	@if [ -z "$$MIGRATION_SECRET" ]; then echo "Error: MIGRATION_SECRET is not set"; exit 1; fi
	@echo "This will DROP ALL LOCAL TABLES. Run 'make migrate' afterward."
	@read -p "Are you sure? (y/N) " confirm && [ "$$confirm" = "y" ] || exit 1
	curl -s -X POST "$(LOCAL_URL)/api/migrate/drop" \
		-H "Authorization: Bearer $$MIGRATION_SECRET" | cat

# ── Production migrations ────────────────────────────

migrate-prod:
	@if [ -z "$$MIGRATION_SECRET" ]; then echo "Error: MIGRATION_SECRET is not set"; exit 1; fi
	curl -s -X POST "$(PROD_URL)/api/migrate" \
		-H "Authorization: Bearer $$MIGRATION_SECRET" | cat

reset-prod:
	@if [ -z "$$MIGRATION_SECRET" ]; then echo "Error: MIGRATION_SECRET is not set"; exit 1; fi
	@echo "WARNING: This will DELETE ALL PRODUCTION DATA. Schema will be preserved."
	@read -p "Type 'yes' to confirm: " confirm && [ "$$confirm" = "yes" ] || exit 1
	curl -s -X POST "$(PROD_URL)/api/migrate/reset" \
		-H "Authorization: Bearer $$MIGRATION_SECRET" | cat

drop-prod:
	@if [ -z "$$MIGRATION_SECRET" ]; then echo "Error: MIGRATION_SECRET is not set"; exit 1; fi
	@echo "WARNING: This will DROP ALL PRODUCTION TABLES. Run 'make migrate-prod' afterward."
	@read -p "Type 'yes' to confirm: " confirm && [ "$$confirm" = "yes" ] || exit 1
	curl -s -X POST "$(PROD_URL)/api/migrate/drop" \
		-H "Authorization: Bearer $$MIGRATION_SECRET" | cat

# ── Utilities ────────────────────────────────────────

push-keys:
	npm run push-keys
