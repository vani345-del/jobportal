# syntax=docker/dockerfile:1.4
FROM node:22-alpine AS builder
WORKDIR /app

ENV NPM_CONFIG_PRODUCTION=false

# copy package files first
COPY package*.json ./

# use BuildKit cache with a simple id
RUN --mount=type=cache,id=npm-cache,target=/root/.npm \
    npm ci

# copy sources and build
COPY . .
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

COPY package*.json ./
ENV NPM_CONFIG_PRODUCTION=true
RUN npm ci --omit=dev

COPY --from=builder /app/dist ./dist
EXPOSE 3000
CMD ["node", "dist/main.js"]