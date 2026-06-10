# syntax=docker/dockerfile:1.4
FROM node:22-alpine AS builder
WORKDIR /app

ENV NPM_CONFIG_PRODUCTION=false

# Copy package files
COPY package*.json ./
# Copy tsconfig and nest-cli
COPY tsconfig*.json ./
COPY nest-cli.json ./

# Install all dependencies
RUN npm ci

# Copy sources
COPY src/ ./src/

# Build
RUN npm run build

# Diagnostic: check build output location
RUN ls -R dist

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

# Install Chromium and dependencies for Puppeteer
RUN apk add --no-cache \
      chromium \
      nss \
      freetype \
      harfbuzz \
      ca-certificates \
      ttf-freefont \
      nodejs \
      yarn

# Tell Puppeteer to use the installed Chromium instead of downloading its own
ENV PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium-browser

# Install production dependencies
COPY package*.json ./
RUN npm ci --omit=dev

# Copy compiled output from builder
COPY --from=builder /app/dist ./dist

# Diagnostic: check final output
RUN ls -la dist

# Railway provides PORT env var, but default to 3000 for local testing
EXPOSE ${PORT:-3000}
CMD ["node", "dist/main.js"]