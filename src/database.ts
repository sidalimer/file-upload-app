import sqlite3 from 'sqlite3';

export class Database {
  private db: sqlite3.Database;

  constructor() {
    this.db = new sqlite3.Database('./files.db');
    this.init();
  }

  private async init() {
    return new Promise((resolve, reject) => {
      this.db.run(`
        CREATE TABLE IF NOT EXISTS files (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          filename TEXT NOT NULL,
          original_name TEXT NOT NULL,
          size INTEGER NOT NULL,
          mime_type TEXT NOT NULL,
          upload_date DATETIME DEFAULT CURRENT_TIMESTAMP,
          file_path TEXT NOT NULL
        )
      `, function(err) {
        if (err) reject(err);
        else resolve(this);
      });
    });
  }

  async saveFile(filename: string, originalName: string, size: number, mimeType: string, filePath: string) {
    return new Promise((resolve, reject) => {
      this.db.run(
        'INSERT INTO files (filename, original_name, size, mime_type, file_path) VALUES (?, ?, ?, ?, ?)',
        [filename, originalName, size, mimeType, filePath],
        function(err) {
          if (err) reject(err);
          else resolve(this);
        }
      );
    });
  }

  async getAllFiles() {
    return new Promise((resolve, reject) => {
      this.db.all('SELECT * FROM files ORDER BY upload_date DESC', function(err, rows) {
        if (err) reject(err);
        else resolve(rows);
      });
    });
  }

  async getFileById(id: number) {
    return new Promise((resolve, reject) => {
      this.db.get('SELECT * FROM files WHERE id = ?', [id], function(err, row) {
        if (err) reject(err);
        else resolve(row);
      });
    });
  }

  async deleteFile(id: number) {
    return new Promise((resolve, reject) => {
      this.db.run('DELETE FROM files WHERE id = ?', [id], function(err) {
        if (err) reject(err);
        else resolve(this);
      });
    });
  }

  close() {
    this.db.close();
  }
}

export const db = new Database();
