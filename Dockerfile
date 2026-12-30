FROM node:22-slim
WORKDIR /app
COPY . .
ENV DB_PATH=/data/data.sqlite
VOLUME /data
EXPOSE 3000
CMD ["node","server/index.js"]
