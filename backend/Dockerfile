# builder
FROM node:22-alpine AS builder
WORKDIR /app

# install build deps (including dev) and build
ENV NPM_CONFIG_PRODUCTION=false

# copy package files first to use layer caching
# Note: Paths are relative to the backend folder because Root Directory is set to backend
COPY package*.json ./

# Use BuildKit cache for npm cache
RUN --mount=type=cache,target=/root/.npm \
    npm ci

# copy rest of backend source and build
COPY . ./
RUN npm run build

# runtime image
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

# copy only package files and install production deps
COPY package*.json ./
ENV NPM_CONFIG_PRODUCTION=true
RUN npm ci --omit=dev

# copy built files
COPY --from=builder /app/dist ./dist

EXPOSE 3000
CMD ["node", "dist/main.js"]
