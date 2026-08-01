FROM node:22-alpine

WORKDIR /app
COPY package.json ./
COPY src ./src

RUN mkdir -p /app/data && chown -R node:node /app/data

ENV NODE_ENV=production
ENV PORT=3001
ENV DATA_PATH=/app/data/crm.sqlite
USER node
EXPOSE 3001

CMD ["node", "src/server.js"]
