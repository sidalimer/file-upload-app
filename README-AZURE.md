# Déploiement sur Azure

## Prérequis

1. **Azure CLI** installé et configuré
2. **Docker** installé localement
3. **Compte Azure** avec permissions pour créer des ressources

## Étapes de déploiement

### Option 1: Déploiement automatique avec le script

```bash
# Rendre le script exécutable
chmod +x deploy.sh

# Exécuter le script de déploiement
./deploy.sh
```

### Option 2: Déploiement manuel

#### 1. Préparer l'application

```bash
# Builder l'image Docker
docker build -t upload-app:latest .

# Tester localement
docker run -p 3001:3001 upload-app:latest
```

#### 2. Créer les ressources Azure

```bash
# Créer le groupe de ressources
az group create --name upload-app-rg --location francecentral

# Créer le Container Registry
az acr create --resource-group upload-app-rg --name uploadappregistry --sku Basic

# Se connecter au registry
az acr login --name uploadappregistry
```

#### 3. Pousser l'image

```bash
# Tagger l'image
docker tag upload-app:latest uploadappregistry.azurecr.io/upload-app:latest

# Pousser
docker push uploadappregistry.azurecr.io/upload-app:latest
```

#### 4. Déployer sur Container Apps

```bash
# Créer le Container App
az containerapp create \
  --resource-group upload-app-rg \
  --name upload-app \
  --image uploadappregistry.azurecr.io/upload-app:latest \
  --registry-server uploadappregistry.azurecr.io \
  --registry-username $(az acr credential show --name uploadappregistry --query username --output tsv) \
  --registry-password $(az acr credential show --name uploadappregistry --query passwords[0].value --output tsv) \
  --target-port 3001 \
  --ingress external \
  --environment variables \
  --set-env-vars NODE_ENV=production PORT=3001
```

## Configuration post-déploiement

### 1. Mettre à jour le CORS

Modifier le fichier `src/server.ts` pour remplacer l'URL Azure :

```typescript
const allowedOrigins = NODE_ENV === 'production' 
  ? ['https://votre-app.azurewebsites.net'] // Remplacer par votre URL réelle
  : ['http://localhost:5173', 'http://127.0.0.1:5173', 'http://127.0.0.1:54221'];
```

### 2. Persistance des fichiers

Pour la persistance des fichiers uploadés, vous avez plusieurs options :

#### Option A: Azure Files (recommandé)
```bash
# Créer un compte de stockage
az storage account create \
  --name uploadfilesstorage \
  --resource-group upload-app-rg \
  --location francecentral \
  --sku Standard_LRS

# Créer un file share
az storage share create \
  --name uploads \
  --account-name uploadfilesstorage \
  --quota 1024
```

#### Option B: Azure Blob Storage
```bash
# Créer un container blob
az storage container create \
  --name uploads \
  --account-name uploadfilesstorage \
  --public-access blob
```

## Monitoring

### Logs
```bash
# Voir les logs de l'application
az containerapp logs show --name upload-app --resource-group upload-app-rg --follow
```

### Métriques
```bash
# Voir les métriques
az monitor metrics list \
  --resource $(az containerapp show --name upload-app --resource-group upload-app-rg --query id --output tsv) \
  --metric "CpuUsage" "MemoryUsage"
```

## Dépannage

### Problèmes courants

1. **Erreur 403 CORS** : Vérifiez que l'URL est correctement configurée dans `server.ts`
2. **Fichiers non persistants** : Configurez un volume Azure Files ou Blob Storage
3. **Erreur 503** : Vérifiez les logs et les ressources allouées

### Commandes utiles

```bash
# Vérifier le statut
az containerapp show --name upload-app --resource-group upload-app-rg

# Redémarrer l'application
az containerapp revision restart --name upload-app --resource-group upload-app-rg

# Supprimer tout (en cas de problème)
az group delete --name upload-app-rg --yes --no-wait
```
