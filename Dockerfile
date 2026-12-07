FROM node:22-alpine

WORKDIR /app

# Enable pnpm via Corepack
RUN corepack enable

# Copy dependency manifests first for better layer caching
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./

# Install dependencies
RUN pnpm install --frozen-lockfile

# Copy application source
COPY tsconfig.json ./
COPY src ./src

# Run as non-root user
RUN chown -R node:node /app
USER node

ENV NODE_ENV=production
ENV PORT=8000

EXPOSE 8000

CMD ["pnpm", "start"]
