.PHONY: help setup dev-tools build-tools serve

help: ## Show available targets
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[33m%-14s\033[0m %s\n", $$1, $$2}'

setup: ## Install Node (via mise) and npm dependencies for tools-app
	@$(MAKE) -C tools-app setup

dev-tools: ## Run the tools-app Vite dev server
	@$(MAKE) -C tools-app dev

build-tools: ## Build tools-app into ./tools/ for GitHub Pages
	@$(MAKE) -C tools-app build

serve: ## Serve the full static site (hub + tools) locally on port 8080
	@python3 -m http.server 8080
