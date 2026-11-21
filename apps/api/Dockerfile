FROM node:22-bookworm-slim

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

RUN mkdir -p /app/uploads && chown -R node:node /app/uploads

ENV NODE_ENV=production \
    PORT=4000 \
    UPLOAD_DIR=/app/uploads

USER node
EXPOSE 4000
CMD ["node_modules/.bin/tsx", "src/server.ts"]