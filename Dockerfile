# ---- build the web app ----
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ARG VITE_DEFAULT_SOURCE=mqtt
ARG VITE_MQTT_URL=ws://localhost:9001
ENV VITE_DEFAULT_SOURCE=$VITE_DEFAULT_SOURCE VITE_MQTT_URL=$VITE_MQTT_URL
RUN npm run build

# ---- serve static files ----
FROM nginx:1.27-alpine AS web
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
