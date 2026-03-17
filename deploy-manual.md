# Déploiement Manuel sur Azure - Guide Étape par Étape

## Étape 1: Installation et Connexion

### 1.1 Installer Azure CLI
```powershell
# Option 1: Winget (recommandé)
winget install Microsoft.AzureCLI

# Option 2: Téléchargement direct
Invoke-WebRequest -Uri https://aka.ms/installazurecliwindows -OutFile .\AzureCLI.msi
Start-Process msiexec.exe -ArgumentList '/I AzureCLI.msi /quiet' -Wait

# Option 3: Chocolatey
choco install azure-cli
```

### 1.2 Vérifier l'installation
```powershell
az --version
```

### 1.3 Se connecter à Azure
```powershell
az login
# Cela ouvrira un navigateur pour la connexion
```

### 1.4 Vérifier la connexion
```powershell
az account show
```

## Étape 2: Création des Ressources Azure

### 2.1 Définir les variables
```powershell
$RESOURCE_GROUP = "upload-app-rg"
$LOCATION = "francecentral"
$CONTAINER_REGISTRY = "uploadappregistry"
$CONTAINER_APP_NAME = "upload-app"
```

### 2.2 Créer le groupe de ressources
```powershell
az group create `
  --name $RESOURCE_GROUP `
  --location $LOCATION
```

### 2.3 Créer le Container Registry (ACR)
```powershell
az acr create `
  --resource-group $RESOURCE_GROUP `
  --name $CONTAINER_REGISTRY `
  --sku Basic
```

## Étape 3: Préparation de l'Image Docker

### 3.1 Builder l'image localement
```powershell
docker build -t upload-app:latest .
```

### 3.2 Tester l'image localement
```powershell
docker run -p 3001:3001 upload-app:latest
# Testez dans votre navigateur: http://localhost:3001
```

### 3.3 Se connecter au Container Registry
```powershell
az acr login --name $CONTAINER_REGISTRY
```

### 3.4 Tagger l'image pour Azure
```powershell
docker tag upload-app:latest $CONTAINER_REGISTRY.azurecr.io/upload-app:latest
```

### 3.5 Pousser l'image vers Azure
```powershell
docker push $CONTAINER_REGISTRY.azurecr.io/upload-app:latest
```

## Étape 4: Déploiement sur Container Apps

### 4.1 Créer l'environnement Container Apps
```powershell
az containerapp env create `
  --resource-group $RESOURCE_GROUP `
  --name upload-app-env
```

### 4.2 Obtenir les credentials du registry
```powershell
$ACR_USERNAME = az acr credential show --name $CONTAINER_REGISTRY --query username --output tsv
$ACR_PASSWORD = az acr credential show --name $CONTAINER_REGISTRY --query "passwords[0].value" --output tsv
```

### 4.3 Créer la Container App
```powershell
az containerapp create `
  --resource-group $RESOURCE_GROUP `
  --name $CONTAINER_APP_NAME `
  --environment upload-app-env `
  --image $CONTAINER_REGISTRY.azurecr.io/upload-app:latest `
  --registry-server $CONTAINER_REGISTRY.azurecr.io `
  --registry-username $ACR_USERNAME `
  --registry-password $ACR_PASSWORD `
  --target-port 3001 `
  --ingress external `
  --min-replicas 1 `
  --max-replicas 3 `
  --cpu 0.5 `
  --memory 1Gi `
  --set-env-vars NODE_ENV=production PORT=3001
```

## Étape 5: Configuration Post-Déploiement

### 5.1 Obtenir l'URL de l'application
```powershell
az containerapp show `
  --resource-group $RESOURCE_GROUP `
  --name $CONTAINER_APP_NAME `
  --query "properties.configuration.ingress.fqdn" `
  --output tsv
```

### 5.2 Mettre à jour le CORS dans le code
Modifiez `src/server.ts` pour remplacer l'URL Azure :
```typescript
const allowedOrigins = NODE_ENV === 'production' 
  ? ['https://VOTRE-URL-AZURE.azurewebsites.net'] // Remplacer par l'URL réelle
  : ['http://localhost:5173', 'http://127.0.0.1:5173', 'http://127.0.0.1:54221'];
```

### 5.3 Rebuilder et redéployer
```powershell
docker build -t upload-app:latest .
docker tag upload-app:latest $CONTAINER_REGISTRY.azurecr.io/upload-app:latest
docker push $CONTAINER_REGISTRY.azurecr.io/upload-app:latest

az containerapp update `
  --resource-group $RESOURCE_GROUP `
  --name $CONTAINER_APP_NAME `
  --image $CONTAINER_REGISTRY.azurecr.io/upload-app:latest
```

## Étape 6: Persistance des Fichiers (Important!)

### 6.1 Créer un compte de stockage
```powershell
az storage account create `
  --name uploadfilesstorage `
  --resource-group $RESOURCE_GROUP `
  --location $LOCATION `
  --sku Standard_LRS
```

### 6.2 Créer un file share
```powershell
az storage share create `
  --name uploads `
  --account-name uploadfilesstorage `
  --quota 1024
```

### 6.3 Connecter le stockage à la Container App
```powershell
az containerapp env storage set `
  --resource-group $RESOURCE_GROUP `
  --name upload-app-env `
  --storage-name upload-files `
  --azure-file-account-name uploadfilesstorage `
  --azure-file-account-key $(az storage account keys list --resource-group $RESOURCE_GROUP --account-name uploadfilesstorage --query "[0].value" --output tsv) `
  --azure-file-share-name uploads `
  --access-mode ReadWrite
```

## Étape 7: Monitoring et Dépannage

### 7.1 Voir les logs
```powershell
az containerapp logs show `
  --name $CONTAINER_APP_NAME `
  --resource-group $RESOURCE_GROUP `
  --follow
```

### 7.2 Voir les métriques
```powershell
az monitor metrics list `
  --resource $(az containerapp show --name $CONTAINER_APP_NAME --resource-group $RESOURCE_GROUP --query id --output tsv) `
  --metric "CpuUsage" "MemoryUsage" `
  --output table
```

### 7.3 Redémarrer l'application
```powershell
az containerapp revision restart `
  --name $CONTAINER_APP_NAME `
  --resource-group $RESOURCE_GROUP
```

## Nettoyage (si nécessaire)
```powershell
az group delete --name $RESOURCE_GROUP --yes --no-wait
```

## Checklist Finale
- [ ] Azure CLI installé et connecté
- [ ] Groupe de ressources créé
- [ ] Container Registry créé
- [ ] Image Docker poussée
- [ ] Container App déployée
- [ ] CORS configuré avec l'URL Azure
- [ ] Stockage persistant configuré
- [ ] Application testée en production
