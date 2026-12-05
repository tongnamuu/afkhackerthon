# Stage 1: Install dependencies and build Vite production bundle
FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

# Stage 2: Minimal production runtime (pure Node built-ins, zero devDependencies)
FROM node:22-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=8080

COPY --from=builder /app/dist ./dist
COPY server.mjs ./server.mjs

USER node
EXPOSE 8080

CMD ["node", "server.mjs"]
