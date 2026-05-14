FROM node:20-alpine

ENV NODE_ENV=production
WORKDIR /app

RUN apk add --no-cache python3 make g++ bash \
    && addgroup -S isms && adduser -S isms -G isms

COPY package.json package-lock.json* ./
RUN npm install --omit=dev --no-audit --no-fund

COPY . .
RUN chown -R isms:isms /app && mkdir -p /data && chown -R isms:isms /data

USER isms
EXPOSE 3000
VOLUME ["/data"]

ENV DATA_DIR=/data
ENV STORAGE_BACKEND=sqlite

ENTRYPOINT ["bash", "/app/docker-entrypoint.sh"]
CMD ["node", "server/index.js"]
