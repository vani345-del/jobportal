# builder stage
FROM node:20-alpine AS builder
WORKDIR /app

# Capture Railway environment variables as Build Args
# Note: Cloudinary/Geoapify keys are client-side and embedded in the built JS bundle,
# so the Docker warning about secrets in ENV is expected and acceptable here.
ARG VITE_CLERK_PUBLISHABLE_KEY
ARG VITE_CLERK_SIGN_IN_URL
ARG VITE_CLERK_SIGN_UP_URL
ARG VITE_API_URL
ARG VITE_GEOAPIFY_API_KEY
ARG VITE_CLOUDINARY_CLOUD_NAME
ARG VITE_CLOUDINARY_UPLOAD_PRESET
ARG VITE_CLOUDINARY_API_KEY
ARG VITE_CLOUDINARY_API_SECRET

# Make them available as ENV for 'npm run build'
ENV VITE_CLERK_PUBLISHABLE_KEY=$VITE_CLERK_PUBLISHABLE_KEY
ENV VITE_CLERK_SIGN_IN_URL=$VITE_CLERK_SIGN_IN_URL
ENV VITE_CLERK_SIGN_UP_URL=$VITE_CLERK_SIGN_UP_URL
ENV VITE_API_URL=$VITE_API_URL
ENV VITE_GEOAPIFY_API_KEY=$VITE_GEOAPIFY_API_KEY
ENV VITE_CLOUDINARY_CLOUD_NAME=$VITE_CLOUDINARY_CLOUD_NAME
ENV VITE_CLOUDINARY_UPLOAD_PRESET=$VITE_CLOUDINARY_UPLOAD_PRESET
ENV VITE_CLOUDINARY_API_KEY=$VITE_CLOUDINARY_API_KEY
ENV VITE_CLOUDINARY_API_SECRET=$VITE_CLOUDINARY_API_SECRET

# Copy package files
COPY package*.json ./

# Install dependencies (including devDeps for build)
RUN npm ci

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
EXPOSE ${PORT:-3000}

# Start command - use Railway's PORT or default to 3000
# Railway automatically detects the port from the application
CMD ["sh", "-c", "serve -s dist -l ${PORT:-3000}"]
