#!/bin/bash

# Script de déploiement pour Azure Container Apps

# Variables
RESOURCE_GROUP="upload-app-rg"
LOCATION="francecentral"
CONTAINER_APP_NAME="upload-app"
CONTAINER_REGISTRY="uploadappregistry"
IMAGE_NAME="upload-app"
TAG="latest"

echo "Déploiement de l'application sur Azure Container Apps..."

# 1. Se connecter à Azure
echo "Connexion à Azure..."
az login

# 2. Créer le groupe de ressources s'il n'existe pas
echo "Création du groupe de ressources..."
az group create \
  --name $RESOURCE_GROUP \
  --location $LOCATION

# 3. Créer le Container Registry
echo "Création du Container Registry..."
az acr create \
  --resource-group $RESOURCE_GROUP \
  --name $CONTAINER_REGISTRY \
  --sku Basic

# 4. Se connecter au Container Registry
echo "Connexion au Container Registry..."
az acr login --name $CONTAINER_REGISTRY

# 5. Builder et pousser l'image
echo "Construction de l'image Docker..."
docker build -t $CONTAINER_REGISTRY.azurecr.io/$IMAGE_NAME:$TAG .

echo "Push de l'image vers Azure Container Registry..."
docker push $CONTAINER_REGISTRY.azurecr.io/$IMAGE_NAME:$TAG

# 6. Créer le Container App
echo "Création du Container App..."
az containerapp create \
  --resource-group $RESOURCE_GROUP \
  --name $CONTAINER_APP_NAME \
  --image $CONTAINER_REGISTRY.azurecr.io/$IMAGE_NAME:$TAG \
  --registry-server $CONTAINER_REGISTRY.azurecr.io \
  --registry-username $(az acr credential show --name $CONTAINER_REGISTRY --query username --output tsv) \
  --registry-password $(az acr credential show --name $CONTAINER_REGISTRY --query passwords[0].value --output tsv) \
  --target-port 3001 \
  --ingress external \
  --environment variables \
  --set-env-vars NODE_ENV=production PORT=3001

# 7. Activer le volume persistant pour les uploads
echo "Configuration du volume persistant..."
az containerapp update \
  --resource-group $RESOURCE_GROUP \
  --name $CONTAINER_APP_NAME \
  --bind storage-account upload-files

echo "Déploiement terminé !"
echo "URL de l'application: $(az containerapp show --resource-group $RESOURCE_GROUP --name $CONTAINER_APP_NAME --query properties.configuration.ingress.fqdn --output tsv)"
