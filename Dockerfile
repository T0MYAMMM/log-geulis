# Multi-stage build:
#   1. deps   — install npm dependencies
#   2. build  — compile Next.js with standalone output
#   3. runner — slim runtime image carrying only what next start needs

FROM node:20-alpine AS deps
WORKDIR /app
COPY package.json ./
RUN npm install --no-audit --no-fund

FROM node:20-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production \
    LOG_DIR=/app/data/logs \
    APP_TITLE="Log Visualizer" \
    PORT=8989

# Copy only the standalone output + the static assets + the public folder.
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/data ./data

EXPOSE 8989
CMD ["node", "server.js"]
