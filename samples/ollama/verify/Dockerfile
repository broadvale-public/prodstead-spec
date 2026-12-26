# The Go server of Ollama alone, without llama.cpp and MLX. Python is for runner.py, which plays llama-server, and for the adapter.
FROM golang:1.26-bookworm AS build
WORKDIR /src
COPY . .
RUN --mount=type=cache,id=verify-ollama-mod,target=/go/pkg/mod --mount=type=cache,id=verify-ollama-go,target=/root/.cache/go-build \
    for i in 1 2 3 4 5; do go mod download && break; done && GOFLAGS=-p=3 GOMAXPROCS=3 go build -trimpath -o /ollama .
FROM python:3.13-slim-bookworm
COPY --from=build /ollama /usr/local/bin/ollama
