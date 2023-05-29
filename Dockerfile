FROM node:18-alpine
ARG NPM_TOKEN
WORKDIR /var/api
COPY . .
RUN npm install
RUN npm run tsc
CMD [ "node", "dist/server.js" ]