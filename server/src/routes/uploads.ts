import { Router } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const router = Router();

const UPLOADS_DIR = path.join(__dirname, '..', '..', 'uploads');

// Asegurar que existe el directorio
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

// POST - Subir archivo
router.post('/', async (req, res) => {
  try {
    const contentType = req.headers['content-type'] || '';

    if (!contentType.includes('multipart/form-data')) {
      return res.status(400).json({ error: 'Content-Type debe ser multipart/form-data' });
    }

    // Leer el body como buffer
    const chunks: Buffer[] = [];
    for await (const chunk of req) {
      chunks.push(chunk);
    }
    const buffer = Buffer.concat(chunks);

    // Parsear multipart form data manualmente (simple)
    const boundary = contentType.split('boundary=')[1];
    if (!boundary) {
      return res.status(400).json({ error: 'Boundary no encontrado' });
    }

    const parts = buffer.toString('binary').split(`--${boundary}`);

    for (const part of parts) {
      if (part.includes('filename="')) {
        // Extraer nombre del archivo
        const filenameMatch = part.match(/filename="([^"]+)"/);
        if (!filenameMatch) continue;

        const originalName = filenameMatch[1];
        const ext = path.extname(originalName);
        const fileId = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        const fileName = `${fileId}${ext}`;

        // Extraer contenido del archivo
        const contentStart = part.indexOf('\r\n\r\n') + 4;
        const contentEnd = part.lastIndexOf('\r\n');
        const fileContent = part.substring(contentStart, contentEnd);

        // Guardar archivo
        const filePath = path.join(UPLOADS_DIR, fileName);
        fs.writeFileSync(filePath, fileContent, 'binary');

        return res.status(201).json({
          id: fileId,
          name: originalName,
          fileName: fileName,
          url: `/api/uploads/${fileName}`,
          type: ext.replace('.', '')
        });
      }
    }

    res.status(400).json({ error: 'No se encontró archivo en la petición' });
  } catch (error) {
    console.error('Error uploading file:', error);
    res.status(500).json({ error: 'Error al subir archivo' });
  }
});

// GET - Descargar archivo
router.get('/:filename', (req, res) => {
  try {
    const filePath = path.join(UPLOADS_DIR, req.params.filename);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'Archivo no encontrado' });
    }

    res.sendFile(filePath);
  } catch (error) {
    console.error('Error downloading file:', error);
    res.status(500).json({ error: 'Error al descargar archivo' });
  }
});

// DELETE - Eliminar archivo
router.delete('/:filename', (req, res) => {
  try {
    const filePath = path.join(UPLOADS_DIR, req.params.filename);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'Archivo no encontrado' });
    }

    fs.unlinkSync(filePath);
    res.json({ message: 'Archivo eliminado exitosamente' });
  } catch (error) {
    console.error('Error deleting file:', error);
    res.status(500).json({ error: 'Error al eliminar archivo' });
  }
});

export default router;
