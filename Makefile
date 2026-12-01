.DEFAULT_GOAL := help

GO ?= go
NPM ?= npm
COMPOSE ?= docker compose
WIN_CC ?= x86_64-w64-mingw32-gcc
ACCOUNT ?= manager_user
BUILD_TAGS ?= production,webkit2_41
PLUGIN_NAMES := tables references documents utilities analytics
LINUX_PLUGINS := $(addprefix build/plugins/,$(addsuffix .so,$(PLUGIN_NAMES)))
WIN_DIR := build/windows-x64
WIN_PLUGINS := $(addprefix $(WIN_DIR)/plugins/,$(addsuffix .dll,$(PLUGIN_NAMES)))

.PHONY: help check deps frontend plugins build windows db demo-data password run start stop test clean

help:
	@echo "make start     Build and run on Arch with Docker Compose"
	@echo "make windows   Cross-build Windows x64 exe and DLLs"
	@echo "make test      Build Linux plugins and run Go tests"
	@echo "make db        Start the PostgreSQL demo"
	@echo "make demo-data Add demo fixtures to the local database"
	@echo "make stop      Stop the PostgreSQL demo"

check:
	@$(GO) version
	@$(NPM) --version
	@pkg-config --exists gtk+-3.0 webkit2gtk-4.1
	@$(COMPOSE) version

deps:
	$(NPM) --prefix desktop/frontend ci
	$(GO) mod download
	cd desktop && $(GO) mod download

frontend:
	$(NPM) --prefix desktop/frontend run build

build/plugins/%.so: plugins/%/main.go go.mod
	@mkdir -p build/plugins
	CGO_ENABLED=1 $(GO) build -trimpath -buildmode=c-shared -o $@ ./plugins/$*

plugins: $(LINUX_PLUGINS)

build: frontend plugins
	cd desktop && CGO_ENABLED=1 $(GO) build -trimpath -tags "$(BUILD_TAGS)" -o career-event .

$(WIN_DIR)/plugins/%.dll: plugins/%/main.go go.mod
	@mkdir -p $(WIN_DIR)/plugins
	GOOS=windows GOARCH=amd64 CGO_ENABLED=1 CC="$(WIN_CC)" $(GO) build -trimpath -buildmode=c-shared -ldflags "-s -w" -o $@ ./plugins/$*

windows: frontend $(WIN_PLUGINS)
	cd desktop && GOOS=windows GOARCH=amd64 CGO_ENABLED=0 $(GO) build -trimpath -tags production -ldflags "-s -w -H windowsgui" -o ../$(WIN_DIR)/CareerEvent.exe .
	@cp -R sql Start-CareerEvent.cmd $(WIN_DIR)/
	@rm -f $(WIN_DIR)/plugins/*.h

db:
	$(COMPOSE) up -d --wait
	$(COMPOSE) exec -T postgres psql -U postgres -d career_event_db -X -v ON_ERROR_STOP=1 -f /opt/career/sql/upgrade_physical_model.sql

	$(COMPOSE) exec -T postgres psql -U postgres -d career_event_db -X -v ON_ERROR_STOP=1 -f /opt/career/sql/authentication.sql

demo-data: db
	$(COMPOSE) exec -T postgres psql -U postgres -d career_event_db -X -v ON_ERROR_STOP=1 -f /opt/career/sql/demo_extension.sql

password:
	$(COMPOSE) exec postgres psql -U postgres -d career_event_db -X -v ON_ERROR_STOP=1 -c "SET password_encryption = 'scram-sha-256'" -c '\password $(ACCOUNT)'

run: build
	@set -a; if [ -f .env ]; then . ./.env; fi; set +a; ./desktop/career-event

start: check deps db
	@if [ "$$($(COMPOSE) exec -T postgres psql -U postgres -d career_event_db -X -Atc "SELECT rolpassword IS NULL FROM pg_authid WHERE rolname='manager_user'")" = t ]; then $(MAKE) password ACCOUNT=manager_user; fi
	$(MAKE) run

stop:
	$(COMPOSE) stop

test: plugins
	$(GO) test ./...

clean:
	rm -rf build desktop/frontend/dist
	rm -f desktop/career-event
