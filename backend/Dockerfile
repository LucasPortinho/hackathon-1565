# Backend Emprio como servidor Node de longa duração (Render, Railway, Fly, Koyeb...). Contexto: pasta backend.
FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY . .
ENV PORT=3333
EXPOSE 3333
# Migração NÃO roda aqui: `npm run db:setup` uma vez contra o banco (ou MIGRATE_ON_BOOT=1).
CMD ["npm", "start"]
