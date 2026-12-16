.PHONY: help setup dev build preview typecheck clean

MISE := mise exec --

help: ## Show available targets
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[33m%-12s\033[0m %s\n", $$1, $$2}'

setup: ## Install Node (via mise) and npm dependencies using gum
	@./scripts/setup.sh

dev: ## Start the Vite dev server
	@$(MISE) npm run dev

build: ## Build production bundle into dist/
	@$(MISE) npm run build

preview: ## Preview the production build locally
	@$(MISE) npm run preview

typecheck: ## Run TypeScript type checking
	@$(MISE) npx tsc --noEmit

clean: ## Remove dist/ and node_modules/
	@rm -rf dist node_modules
