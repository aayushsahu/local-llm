SHELL := /bin/bash
.DEFAULT_GOAL := help

.PHONY: help install docker-up docker-down setup build start dev

help:
	@printf "Usage:\n"
	@printf "  make install     Install npm dependencies\n"
	@printf "  make docker-up   Start the Ollama Docker service\n"
	@printf "  make docker-down Stop the Ollama Docker service\n"
	@printf "  make setup       Start Docker and pull configured Ollama models\n"
	@printf "  make build       Build the frontend bundle\n"
	@printf "  make start       Run the backend server\n"
	@printf "  make dev         Run the frontend development server\n"

install:
	npm install

# Start the local Ollama container in detached mode.
docker-up:
	docker compose up -d

# Stop the local Ollama container.
docker-down:
	docker compose down

# Start Docker and pull models from config/ollama-models.json.
setup: docker-up
	@echo "Pulling models from config/ollama-models.json..."
	bash setup.sh

# Build the production frontend assets.
build:
	npm run build

# Run the backend Node server.
start:
	npm start

# Run the Vite frontend dev server.
dev:
	npm run dev
