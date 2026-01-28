FROM node:22-alpine AS builder
WORKDIR /app/backend

ENV NPM_CONFIG_PRODUCTION=false

COPY backend/package*.json ./
RUN npm ci

COPY backend/ ./
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app/backend
ENV NODE_ENV=production

COPY backend/package*.json ./
ENV NPM_CONFIG_PRODUCTION=true
RUN npm ci --omit=dev

COPY --from=builder /app/backend/dist ./dist
EXPOSE 3000
CMD ["node", "dist/main.js"]