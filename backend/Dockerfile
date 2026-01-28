# syntax=docker/dockerfile:1.4
FROM node:22-alpine AS builder
WORKDIR /app

ENV NPM_CONFIG_PRODUCTION=false

# copy only backend package files first (for caching)
COPY package*.json ./

# use BuildKit cache for npm cache
RUN --mount=type=cache,id=npm-cache,target=/root/.npm \
    npm ci

# copy all backend sources (context: backend/)
COPY . .

# build (produces ./dist)
RUN npm run build

# runtime image
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

# install only production deps
COPY package*.json ./
ENV NPM_CONFIG_PRODUCTION=true
RUN npm ci --omit=dev

# copy the compiled output
COPY --from=builder /app/dist ./dist

EXPOSE 3000
CMD ["node", "dist/main.js"]