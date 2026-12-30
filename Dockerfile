FROM node:24-bookworm-slim
WORKDIR /app
RUN mkdir /data && chown node:node /data
COPY server.mjs .
COPY public public
USER node
ENV HOST=0.0.0.0 DB=/data/market.db
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=4s CMD node -e "fetch('http://127.0.0.1:3000/health').then(r=>process.exit(r.ok?0:1))"
CMD ["node","server.mjs"]
