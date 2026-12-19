# Cloud Run image: the built site, the small Node server and its runtime
# dependencies; not the toolchain.

FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/dist ./dist
COPY server ./server
COPY src/content ./src/content
# Only used by the file backend; on Cloud Run, GCS_BUCKET holds everything.
RUN mkdir -p content && chown node:node content
USER node

# Cloud Run sets PORT; this is the default for running the image elsewhere.
ENV PORT=8080
EXPOSE 8080
CMD ["node", "server/index.js"]
