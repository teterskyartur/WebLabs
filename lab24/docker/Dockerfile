# Multi-stage сборка: установка зависимостей и минимальный runtime-образ (alpine).
FROM node:20-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm install --omit=dev

FROM node:20-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY --from=deps /app/node_modules ./node_modules
COPY package.json ./
COPY server.js ./
COPY src ./src
COPY migrations ./migrations
EXPOSE 3000 3001
CMD ["node", "server.js"]
