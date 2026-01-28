# builder stage
FROM node:20-alpine AS builder
WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm install

# Copy source and build
COPY . .
RUN npm run build

# runtime stage
FROM node:20-alpine
WORKDIR /app

# Install 'serve' package to serve static files
RUN npm install -g serve

# Copy built assets from builder stage
COPY --from=builder /app/dist ./dist

# The Port 'serve' uses by default is 3000, 
# but Railway will provide the PORT env var.
EXPOSE 3000

# Start command
CMD ["serve", "-s", "dist", "-l", "3000"]
