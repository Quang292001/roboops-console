FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts
COPY src/core ./src/core
COPY src/transport/protocol.ts ./src/transport/protocol.ts
COPY simulator ./simulator
USER node
CMD ["node", "simulator/index.ts"]
