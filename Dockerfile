# Étape 1: Build stage
FROM node:22-alpine AS builder

WORKDIR /app

# Copier les fichiers de package
COPY package*.json ./

# Installer les dépendances
RUN npm ci

# Copier le code source
COPY . .

# Builder uniquement le frontend
RUN npm run build

# Étape 2: Production stage
FROM node:22-alpine AS production

WORKDIR /app

# Copier les fichiers de package
COPY package*.json ./

# Installer toutes les dépendances (tsx inclus pour le runtime)
RUN npm ci && npm cache clean --force

# Copier le build frontend depuis le builder stage
COPY --from=builder /app/dist /app/dist

# Copier le code source du backend
COPY src ./src

# Copier aussi le dossier public (au cas où)
COPY --from=builder /app/public ./public

# Créer le dossier uploads
RUN mkdir -p uploads

# Exposer le port
EXPOSE 3001

# Variables d'environnement
ENV NODE_ENV=production
ENV PORT=3001

# Démarrer l'application avec tsx
CMD ["npx", "tsx", "src/server.ts"]
