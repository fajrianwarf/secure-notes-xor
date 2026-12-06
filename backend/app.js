const path = require('node:path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const express = require('express');
const db = require('./db');
const { encrypt, decrypt } = require('./xor');

const app = express();
const key = process.env.ENCRYPTION_KEY;
const port = Number(process.env.PORT || 3000);

app.use(express.json({ limit: '64kb' }));
app.use(express.static(path.join(__dirname, '../frontend')));

function badRequest(message) {
  const error = new Error(message);
  error.status = 400;
  return error;
}

function readNote(body) {
  const title = typeof body?.title === 'string' ? body.title.trim() : '';
  const content = typeof body?.content === 'string' ? body.content.trim() : '';
  if (!title || !content || title.length > 200 || content.length > 2000) {
    throw badRequest('Judul (maks. 200) dan isi (maks. 2000) wajib diisi.');
  }
  return { title, content };
}

function noteId(value) {
  const id = Number(value);
  if (!/^\d+$/.test(value) || id < 1 || id > 4294967295) {
    throw badRequest('ID catatan tidak valid.');
  }
  return id;
}

// READ: ambil ciphertext, lalu dekripsi untuk ditampilkan.
app.get('/api/notes', async (req, res, next) => {
  try {
    const [rows] = await db.execute(`
      SELECT id, title, content,
             UNIX_TIMESTAMP(created_at) AS created_at,
             UNIX_TIMESTAMP(updated_at) AS updated_at
      FROM notes ORDER BY id DESC
    `);
    res.json(rows.map(row => ({
      id: row.id,
      title: decrypt(row.title, key),
      content: decrypt(row.content, key),
      encryptedTitle: row.title,
      encryptedContent: row.content,
      createdAt: row.created_at == null ? null : new Date(Number(row.created_at) * 1000).toISOString(),
      updatedAt: row.updated_at == null ? null : new Date(Number(row.updated_at) * 1000).toISOString()
    })));
  } catch (error) { next(error); }
});

// Khusus demo lokal: tampilkan key hanya saat panel dekripsi dibuka.
app.get('/api/demo/key', (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ key });
});

// CREATE: enkripsi sebelum INSERT
app.post('/api/notes', async (req, res, next) => {
  try {
    const { title, content } = readNote(req.body);
    const [result] = await db.execute(
      'INSERT INTO notes (title, content) VALUES (?, ?)',
      [encrypt(title, key), encrypt(content, key)]
    );
    res.status(201).json({ id: result.insertId });
  } catch (error) { next(error); }
});

// UPDATE: enkripsi ulang sebelum UPDATE
app.put('/api/notes/:id', async (req, res, next) => {
  try {
    const id = noteId(req.params.id);
    const { title, content } = readNote(req.body);
    const [result] = await db.execute(
      'UPDATE notes SET title = ?, content = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [encrypt(title, key), encrypt(content, key), id]
    );
    if (!result.affectedRows) return res.status(404).json({ message: 'Catatan tidak ditemukan.' });
    res.json({ id });
  } catch (error) { next(error); }
});

// DELETE: hapus notes berdasarkan ID
app.delete('/api/notes/:id', async (req, res, next) => {
  try {
    const [result] = await db.execute('DELETE FROM notes WHERE id = ?', [noteId(req.params.id)]);
    if (!result.affectedRows) return res.status(404).json({ message: 'Catatan tidak ditemukan.' });
    res.sendStatus(204);
  } catch (error) { next(error); }
});

app.use('/api', (req, res) => res.status(404).json({ message: 'Endpoint tidak ditemukan.' }));
app.use((error, req, res, next) => {
  if (error.status === 400) return res.status(400).json({ message: error.type === 'entity.parse.failed' ? 'JSON tidak valid.' : error.message });
  if (error.status === 413) return res.status(413).json({ message: 'Request terlalu besar.' });
  console.error(error.message);
  res.status(500).json({ message: 'Terjadi kesalahan pada server. Periksa terminal.' });
});

async function start() {
  try {
    console.log('Starting Secure Notes...');

    if (!key) {
      throw new Error('ENCRYPTION_KEY is required');
    }

    console.log('Connecting to MySQL...');

    await db.execute('SELECT 1');

    console.log('MySQL connected successfully.');

    await db.execute('SELECT 1 FROM notes LIMIT 1');

    console.log('Database schema verified.');

    app.listen(port, '127.0.0.1', () => {
      console.log(`Secure Notes: http://127.0.0.1:${port}`);
    });
  } catch (error) {
    console.error('Startup failed:', error);
    await db.end();
    process.exitCode = 1;
  }
}

start();
