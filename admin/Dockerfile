FROM node:20-alpine

WORKDIR /app

# Install dependencies
COPY admin/package.json admin/package-lock.json ./
RUN npm ci

# Copy code
COPY admin/ ./

# Build Next.js app
RUN npm run build

# Expose port
EXPOSE 3001

ENV PORT=3001
ENV NODE_ENV=production

# Start Next.js app
CMD ["npm", "run", "start"]
