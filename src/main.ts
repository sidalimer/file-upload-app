import './style.css'

document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
  <div class="container">
    <h1>Upload de Fichiers</h1>
    
    <div class="upload-section">
      <h2>Télécharger un fichier</h2>
      <form id="uploadForm" enctype="multipart/form-data">
        <input type="file" id="fileInput" name="file" required>
        <button type="submit">Uploader</button>
      </form>
      <div id="uploadStatus"></div>
    </div>

    <div class="files-section">
      <h2>Fichiers uploadés</h2>
      <div id="filesList"></div>
    </div>
  </div>
`

// Gestion de l'upload
const uploadForm = document.getElementById('uploadForm') as HTMLFormElement;
const fileInput = document.getElementById('fileInput') as HTMLInputElement;
const uploadStatus = document.getElementById('uploadStatus');
const filesList = document.getElementById('filesList');

uploadForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const file = fileInput.files?.[0];
  if (!file) return;

  const formData = new FormData();
  formData.append('file', file);

  try {
    const response = await fetch('http://localhost:3001/upload', {
      method: 'POST',
      body: formData
    });

    const result = await response.json();

    if (response.ok) {
      uploadStatus!.innerHTML = `<div class="success">Fichier uploadé avec succès!</div>`;
      fileInput.value = '';
      loadFiles();
    } else {
      uploadStatus!.innerHTML = `<div class="error">Erreur: ${result.error}</div>`;
    }
  } catch (error) {
    uploadStatus!.innerHTML = `<div class="error">Erreur de connexion au serveur</div>`;
  }
});

// Charger la liste des fichiers
async function loadFiles() {
  try {
    const response = await fetch('http://localhost:3001/files');
    const files = await response.json();

    filesList!.innerHTML = files.map((file: any) => `
      <div class="file-item">
        <div class="file-info">
          <strong>${file.original_name}</strong>
          <br>
          <small>Taille: ${(file.size / 1024).toFixed(2)} KB | 
          Type: ${file.mime_type} | 
          Date: ${new Date(file.upload_date).toLocaleString()}</small>
        </div>
        <div class="file-actions">
          <a href="http://localhost:3001/uploads/${file.filename}" download="${file.original_name}" class="download-btn">Télécharger</a>
          <button onclick="deleteFile(${file.id})" class="delete-btn">Supprimer</button>
        </div>
      </div>
    `).join('');
  } catch (error) {
    filesList!.innerHTML = '<div class="error">Erreur lors du chargement des fichiers</div>';
  }
}

// Supprimer un fichier
(window as any).deleteFile = async (id: number) => {
  if (!confirm('Êtes-vous sûr de vouloir supprimer ce fichier?')) return;

  try {
    const response = await fetch(`http://localhost:3001/files/${id}`, {
      method: 'DELETE'
    });

    if (response.ok) {
      loadFiles();
    } else {
      alert('Erreur lors de la suppression');
    }
  } catch (error) {
    alert('Erreur de connexion au serveur');
  }
};

// Charger les fichiers au démarrage
loadFiles();
