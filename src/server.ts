import express from 'express';
import multer from 'multer';
import path from 'path';
import cors from 'cors';
import { db } from './database';

const app = express();
const PORT = process.env.PORT || 3001;

// Créer le dossier uploads s'il n'existe pas
import fs from 'fs';
const uploadsDir = './uploads';
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir);
}

// Configuration de multer pour le stockage des fichiers
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (_req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({ 
  storage: storage,
  limits: {
    fileSize: 50 * 1024 * 1024 // 50MB max
  },
  fileFilter: (_req, _file, cb) => {
    // Accepter tous les types de fichiers pour l'instant
    cb(null, true);
  }
});

// Middleware pour gérer le CORS - accepte toutes les origines
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: false
}));

// DEBUG: Test si le fichier existe
app.use((req, _res, next) => {
  console.log(`[DEBUG] Route appelée: ${req.method} ${req.path}`);
  console.log(`[DEBUG] Fichier existe: ${fs.existsSync('/app/dist/index.html')}`);
  next();
});

// Route pour la racine - PRIORITÉ MAXIMALE
app.get('/', (_req, res) => {
  console.log('[DEBUG] Route / appelée');
  try {
    const htmlContent = fs.readFileSync('/app/dist/index.html', 'utf8');
    res.setHeader('Content-Type', 'text/html');
    res.send(htmlContent);
  } catch (error) {
    console.error('[DEBUG] Erreur lecture index.html:', error);
    res.status(500).send('Erreur: index.html non trouvé');
  }
});

// Middleware pour servir les fichiers statiques (sans index)
app.use(express.static('/app/dist', { index: false }));
app.use('/uploads', express.static('/app/uploads'));

// Middleware pour parser le JSON
app.use(express.json());

// Route pour uploader un fichier
app.post('/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Aucun fichier fourni' });
    }

    const fileData = {
      filename: req.file.filename,
      originalName: req.file.originalname,
      size: req.file.size,
      mimeType: req.file.mimetype,
      filePath: req.file.path
    };

    await db.saveFile(
      fileData.filename,
      fileData.originalName,
      fileData.size,
      fileData.mimeType,
      fileData.filePath
    );

    res.json({ 
      message: 'Fichier uploadé avec succès',
      file: fileData
    });
  } catch (error) {
    console.error('Erreur lors de l\'upload:', error);
    res.status(500).json({ error: 'Erreur lors de l\'upload: ' + (error as Error).message });
  }
});

// Middleware pour gérer les erreurs Multer
app.use((error: any, _req: any, res: any, next: any) => {
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'Fichier trop volumineux (max 50MB)' });
    }
    return res.status(400).json({ error: 'Erreur Multer: ' + error.message });
  }
  next(error);
});

// Route pour récupérer tous les fichiers
app.get('/files', async (_req, res) => {
  try {
    const files = await db.getAllFiles();
    res.json(files);
  } catch (error) {
    console.error('Erreur lors de la récupération des fichiers:', error);
    res.status(500).json({ error: 'Erreur lors de la récupération des fichiers' });
  }
});

// Route pour supprimer un fichier
app.delete('/files/:id', async (req, res) => {
  try {
    const fileId = parseInt(req.params.id);
    const file = await db.getFileById(fileId) as any;
    if (!file) {
      return res.status(404).json({ error: 'Fichier non trouvé' });
    }

    // Supprimer le fichier physique
    if (fs.existsSync(file.file_path)) {
      fs.unlinkSync(file.file_path);
    }

    // Supprimer de la base de données
    await db.deleteFile(fileId);

    res.json({ message: 'Fichier supprimé avec succès' });
  } catch (error) {
    console.error('Erreur lors de la suppression:', error);
    res.status(500).json({ error: 'Erreur lors de la suppression' });
  }
});

// Route pour la racine - HTML COMPLETEMENT AUTONOME
app.get('/', (_req, res) => {
  res.setHeader('Content-Type', 'text/html');
  res.send(`<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Upload de Fichiers</title>
    <style>
        body { font-family: Arial, sans-serif; max-width: 800px; margin: 50px auto; padding: 20px; background: #1a1a2e; color: white; }
        h1 { text-align: center; color: #eee; }
        .upload-section { background: #16213e; padding: 20px; border-radius: 8px; margin-bottom: 20px; }
        .file-list { background: #16213e; padding: 20px; border-radius: 8px; }
        input[type="file"] { margin: 10px 0; padding: 10px; background: #0f3460; color: white; border: none; border-radius: 4px; }
        button { background: #e94560; color: white; padding: 10px 20px; border: none; border-radius: 4px; cursor: pointer; margin: 5px; }
        button:hover { background: #c13651; }
        #message { margin: 10px 0; padding: 10px; border-radius: 4px; }
        .success { background: #28a745; }
        .error { background: #dc3545; }
        .file-item { display: flex; justify-content: space-between; align-items: center; padding: 10px; border-bottom: 1px solid #0f3460; }
    </style>
</head>
<body>
    <h1>📁 Upload de Fichiers</h1>
    
    <div class="upload-section">
        <h2>Télécharger un fichier</h2>
        <input type="file" id="fileInput">
        <button onclick="uploadFile()">📤 Uploader</button>
        <div id="message"></div>
    </div>
    
    <div class="file-list">
        <h2>Fichiers uploadés</h2>
        <div id="filesList"><p>Chargement...</p></div>
    </div>
    
    <script>
        // URL relative - fonctionne sur tous les environnements
        const API_URL = '';
        
        function showMessage(text, isError) {
            const msg = document.getElementById('message');
            msg.textContent = text;
            msg.className = isError ? 'error' : 'success';
            setTimeout(function() { msg.textContent = ''; }, 5000);
        }
        
        async function uploadFile() {
            const input = document.getElementById('fileInput');
            if (!input.files[0]) {
                showMessage('Veuillez sélectionner un fichier', true);
                return;
            }
            
            const formData = new FormData();
            formData.append('file', input.files[0]);
            
            try {
                const response = await fetch(API_URL + '/upload', {
                    method: 'POST',
                    body: formData
                });
                const data = await response.json();
                
                if (response.ok) {
                    showMessage('✅ Fichier uploadé avec succès!', false);
                    loadFiles();
                    input.value = '';
                } else {
                    showMessage(data.error || '❌ Erreur lors de l\'upload', true);
                }
            } catch (error) {
                showMessage('❌ Erreur de connexion: ' + error.message, true);
            }
        }
        
        async function loadFiles() {
            try {
                const response = await fetch(API_URL + '/files');
                const files = await response.json();
                
                const list = document.getElementById('filesList');
                if (files.length === 0) {
                    list.innerHTML = '<p>Aucun fichier uploadé</p>';
                    return;
                }
                
                let html = '';
                for (let i = 0; i < files.length; i++) {
                    const f = files[i];
                    const size = (f.size / 1024).toFixed(2);
                    html += '<div class="file-item">' +
                        '<span>' + f.original_name + ' (' + size + ' KB)</span>' +
                        '<div>' +
                            '<button onclick="downloadFile(' + f.id + ')">⬇️ Télécharger</button>' +
                            '<button onclick="deleteFile(' + f.id + ')">🗑️ Supprimer</button>' +
                        '</div>' +
                    '</div>';
                }
                list.innerHTML = html;
            } catch (error) {
                document.getElementById('filesList').innerHTML = '<p>❌ Erreur lors du chargement: ' + error.message + '</p>';
            }
        }
        
        async function deleteFile(id) {
            if (!confirm('Supprimer ce fichier ?')) return;
            
            try {
                const response = await fetch(API_URL + '/files/' + id, { method: 'DELETE' });
                if (response.ok) {
                    showMessage('🗑️ Fichier supprimé', false);
                    loadFiles();
                }
            } catch (error) {
                showMessage('❌ Erreur lors de la suppression', true);
            }
        }
        
        function downloadFile(id) {
            window.open(API_URL + '/files/' + id, '_blank');
        }
        
        loadFiles();
    </script>
</body>
</html>`);
});

// Route pour uploader un fichier
app.post('/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Aucun fichier fourni' });
    }

    const fileData = {
      filename: req.file.filename,
      originalName: req.file.originalname,
      size: req.file.size,
      mimeType: req.file.mimetype,
      filePath: req.file.path
    };

    await db.saveFile(
      fileData.filename,
      fileData.originalName,
      fileData.size,
      fileData.mimeType,
      fileData.filePath
    );

    res.json({ 
      message: 'Fichier uploadé avec succès',
      file: fileData
    });
  } catch (error) {
    console.error('Erreur lors de l\'upload:', error);
    res.status(500).json({ error: 'Erreur lors de l\'upload: ' + (error as Error).message });
  }
});

// Middleware pour gérer les erreurs Multer
app.use((error: any, _req: any, res: any, next: any) => {
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'Fichier trop volumineux (max 50MB)' });
    }
    return res.status(400).json({ error: 'Erreur Multer: ' + error.message });
  }
  next(error);
});

// Route pour récupérer tous les fichiers
app.get('/files', async (_req, res) => {
  try {
    const files = await db.getAllFiles();
    res.json(files);
  } catch (error) {
    console.error('Erreur lors de la récupération des fichiers:', error);
    res.status(500).json({ error: 'Erreur lors de la récupération des fichiers' });
  }
});

// Route pour supprimer un fichier
app.delete('/files/:id', async (req, res) => {
  try {
    const fileId = parseInt(req.params.id);
    const file = await db.getFileById(fileId) as any;
    if (!file) {
      return res.status(404).json({ error: 'Fichier non trouvé' });
    }

    // Supprimer le fichier physique
    if (fs.existsSync(file.file_path)) {
      fs.unlinkSync(file.file_path);
    }

    // Supprimer de la base de données
    await db.deleteFile(fileId);

    res.json({ message: 'Fichier supprimé avec succès' });
  } catch (error) {
    console.error('Erreur lors de la suppression:', error);
    res.status(500).json({ error: 'Erreur lors de la suppression' });
  }
});

// Route catch-all - rediriger vers racine
app.get('*', (_req, res) => {
  res.redirect('/');
});

// Démarrer le serveur
app.listen(PORT, () => {
  console.log(`Serveur démarré sur http://localhost:${PORT}`);
});
