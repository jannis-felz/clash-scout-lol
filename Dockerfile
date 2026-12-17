# Stage 1: Build standalone Windows LCU connector (.exe) with zero external Go deps
FROM golang:1.22-alpine AS connector-builder
WORKDIR /src/connector
COPY connector/go.mod ./
COPY connector/main.go ./
RUN CGO_ENABLED=0 GOOS=windows GOARCH=amd64 go build -ldflags="-s -w" -o /out/ClashScout.exe .

# Stage 2: Build React + Vite + Tailwind frontend
FROM node:22-bookworm-slim AS frontend-builder
WORKDIR /src/frontend
COPY frontend/package.json ./
RUN npm install
COPY frontend/ ./
RUN npm run build

# Stage 3: Build TypeScript Fastify + SQLite backend
FROM node:22-bookworm-slim AS backend-builder
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*
WORKDIR /src/backend
COPY backend/package.json ./
RUN npm install
COPY backend/ ./
RUN npm run build && npm prune --omit=dev

# Stage 4: Lean production runtime
FROM node:22-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV DATA_DIR=/app/data

COPY --from=backend-builder /src/backend/node_modules ./node_modules
COPY --from=backend-builder /src/backend/dist ./dist
COPY --from=backend-builder /src/backend/package.json ./package.json
COPY --from=frontend-builder /src/frontend/dist ./public
COPY --from=connector-builder /out/ClashScout.exe ./downloads/ClashScout.exe

RUN mkdir -p /app/data

EXPOSE 3000
CMD ["node", "dist/index.js"]
