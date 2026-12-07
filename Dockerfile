# Single image: builds the React client and serves it from the Express API.
# Local: docker compose up --build   (starts MongoDB too)
# Hosted: docker build -t hometown-hub . && docker run -p 5000:5000 -e MONGO_URI=... -e JWT_SECRET=... -e CLIENT_URL=https://your-domain hometown-hub

FROM node:22-alpine AS client
WORKDIR /app/client
COPY client/package*.json ./
RUN npm ci
COPY client/ ./
RUN npm run build

FROM node:22-alpine AS server
ENV NODE_ENV=production
WORKDIR /app/server
COPY server/package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY server/ ./
COPY --from=client /app/client/dist /app/client/dist
RUN mkdir -p /app/server/uploads && chown -R node:node /app/server/uploads
ENV SERVE_CLIENT=true PORT=5000
EXPOSE 5000
USER node
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD wget -qO- http://127.0.0.1:5000/api/v1/health || exit 1
CMD ["node", "src/server.js"]
