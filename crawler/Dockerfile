FROM mcr.microsoft.com/playwright:v1.51.0-noble
WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev
COPY tsconfig.json ./
COPY src ./src
CMD ["npm","start"]
