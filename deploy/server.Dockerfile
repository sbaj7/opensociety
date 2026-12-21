FROM node:24-bookworm-slim
WORKDIR /srv/app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund && mkdir -p /var/lib/opensociety && chown node:node /var/lib/opensociety
COPY public ./public
COPY dedicated ./dedicated
COPY runtime ./runtime
COPY src ./src
COPY sdk ./sdk
USER node
ENV HOST=0.0.0.0 PORT=8090 DB_PATH=/var/lib/opensociety/programs.sqlite
EXPOSE 8090/tcp 8090/udp
CMD ["node","runtime/spatial.mjs"]
