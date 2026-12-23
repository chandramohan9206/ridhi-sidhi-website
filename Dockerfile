FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production RS_CONTAINER=1
COPY --chown=node:node server.mjs database.mjs snapshots.mjs ./
COPY --chown=node:node dist ./dist
EXPOSE 3000
CMD ["node","server.mjs"]
