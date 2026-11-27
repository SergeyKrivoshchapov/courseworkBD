GO ?= go
LIBEXT = so
ifeq ($(OS),Windows_NT)
LIBEXT = dll
endif
.PHONY: modules test smoke
modules:
	@mkdir -p build/plugins
	@for module in references tables documents analytics utilities; do $(GO) build -buildmode=c-shared -o build/plugins/$${module}.$(LIBEXT) ./plugins/$$module || exit 1; done

test: modules
	$(GO) test ./internal/... ./tests/...

smoke: modules
	$(GO) run ./cmd/smoke
