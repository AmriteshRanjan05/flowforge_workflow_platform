# syntax=docker/dockerfile:1

FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY prisma ./prisma
COPY prisma.config.ts tsconfig.json tsconfig.build.json ./
COPY src ./src

# Placeholder URL lets Prisma generate TypeScript client types during image build without secrets.
ENV DATABASE_URL="mysql://placeholder:placeholder@127.0.0.1:3306/flowforge"
RUN npx prisma generate && npm run build

# Dedicated production migrator image containing Prisma CLI + tsx for schema deploy and controlled seeding.
FROM node:22-alpine AS migrator
WORKDIR /app

RUN addgroup -S flowforge && adduser -S -G flowforge flowforge

COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/package-lock.json ./package-lock.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/prisma.config.ts ./prisma.config.ts
COPY --from=builder /app/src ./src
COPY certs ./certs

ENV NODE_ENV=production
ENV DB_SSL_CA_PATH=/app/certs/rds-global-bundle.pem
RUN chown -R flowforge:flowforge /app
USER flowforge

CMD ["npx", "prisma", "migrate", "deploy"]

# Minimal production API runtime image (excludes devDependencies such as Prisma CLI and tsx).
FROM node:22-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV DB_SSL_MODE=verify_full
ENV DB_SSL_CA_PATH=/app/certs/rds-global-bundle.pem
RUN addgroup -S flowforge && adduser -S -G flowforge flowforge

COPY package.json package-lock.json ./
RUN npm ci --omit=dev \
  && npm cache clean --force \
  && rm -rf /app/node_modules/effect /app/node_modules/prisma /app/node_modules/@prisma/config \
            /app/node_modules/@prisma/dev /app/node_modules/@prisma/engines \
            /app/node_modules/@prisma/engines-version /app/node_modules/@prisma/fetch-engine \
            /app/node_modules/@prisma/query-plan-executor /app/node_modules/@prisma/streams-local \
            /app/node_modules/@prisma/studio-core \
            /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
            /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack

COPY --from=builder /app/dist ./dist
COPY certs ./certs

RUN chown -R flowforge:flowforge /app
USER flowforge

EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://127.0.0.1:4000/api/v1/health >/dev/null || exit 1

CMD ["node", "dist/server.js"]
