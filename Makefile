.DEFAULT_GOAL := help

APP_NAME     ?= career-event
GO           ?= go
NPM          ?= npm
DOCKER       ?= docker
COMPOSE      ?= $(DOCKER) compose
PKG_CONFIG   ?= pkg-config

DESKTOP_DIR  := desktop
FRONTEND_DIR := $(DESKTOP_DIR)/frontend
APP_BINARY   := $(DESKTOP_DIR)/$(APP_NAME)

WEBKIT_41 := $(shell $(PKG_CONFIG) --exists webkit2gtk-4.1 2>/dev/null && echo yes)

ifeq ($(WEBKIT_41),yes)
    BUILD_TAGS ?= production,webkit2_41
else
    BUILD_TAGS ?= production
endif

.PHONY: help check deps frontend backend build \
        db db-stop db-restart db-down \
        run start stop restart logs status clean test

help:
	@echo "CareerEvent — available commands:"
	@echo ""
	@echo "  make check       Check dependencies"
	@echo "  make deps        Install project dependencies"
	@echo "  make frontend    Build frontend"
	@echo "  make backend     Build backend"
	@echo "  make build       Build application"
	@echo "  make db          Start database"
	@echo "  make db-stop     Stop database"
	@echo "  make db-restart  Restart database"
	@echo "  make db-down     Remove database container"
	@echo "  make run         Run existing executable"
	@echo "  make start       Build and launch application"
	@echo "  make stop        Stop database"
	@echo "  make restart     Restart database and launch app"
	@echo "  make logs        Show database logs"
	@echo "  make status      Show container status"
	@echo "  make test        Run Go tests"
	@echo "  make clean       Remove build artifacts"

check:
	@command -v $(GO) >/dev/null
	@command -v $(NPM) >/dev/null
	@command -v $(PKG_CONFIG) >/dev/null
	@$(COMPOSE) version
	@$(PKG_CONFIG) --exists gtk+-3.0
	@$(PKG_CONFIG) --exists libpq
	@$(PKG_CONFIG) --exists webkit2gtk-4.1 || \
	 $(PKG_CONFIG) --exists webkit2gtk-4.0
	@echo "Dependencies OK"
	@echo "Build tags: $(BUILD_TAGS)"

deps:
	$(GO) mod download
	cd $(DESKTOP_DIR) && $(GO) mod download
	cd $(FRONTEND_DIR) && $(NPM) ci

frontend:
	cd $(FRONTEND_DIR) && $(NPM) run build

backend: frontend
	cd $(DESKTOP_DIR) && CGO_ENABLED=1 $(GO) build \
		-tags "$(BUILD_TAGS)" \
		-o "$(APP_NAME)" .

build: backend

db:
	$(COMPOSE) up -d --wait

db-stop:
	$(COMPOSE) stop

db-restart: db-stop
	$(COMPOSE) up -d --wait

db-down:
	$(COMPOSE) down

run: db
	@test -x "$(APP_BINARY)" || \
		{ echo "Run make build first"; exit 1; }
	cd $(DESKTOP_DIR) && ./$(APP_NAME)

start: check deps build
	$(MAKE) run

stop: db-stop

restart: db-restart
	$(MAKE) run

logs:
	$(COMPOSE) logs -f

status:
	$(COMPOSE) ps

test:
	$(GO) test ./...
	cd $(DESKTOP_DIR) && $(GO) test \
		-tags "$(BUILD_TAGS)" ./...

clean:
	rm -f "$(APP_BINARY)"
	rm -rf "$(FRONTEND_DIR)/dist"
