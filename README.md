# Secure Notes XOR

Aplikasi CRUD catatan menggunakan Express, MySQL, dan kriptografi simetris Stream XOR (repeating-key XOR). Data dienkripsi sebelum disimpan dan didekripsi saat dibaca.

## Requirements

- Node.js 22+ dan npm
- MySQL 8.4 (disarankan)
- Docker (opsional)

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Salin `.env.example` menjadi `.env` dan sesuaikan konfigurasi database.

3. Siapkan MySQL dengan salah satu cara berikut:

   **Docker:**

   ```bash
   docker compose up -d
   ```

   Database dan tabel dibuat otomatis saat inisialisasi pertama.

   **Standalone:** Jalankan MySQL, buat database dan user sesuai `.env`, lalu import `database/dump.sql` ke database tersebut.

4. Jalankan aplikasi setelah MySQL siap:

   ```bash
   npm run dev
   ```

   Buka http://localhost:3000 (sesuaikan dengan `PORT` di `.env`).

## Project Structure

```text
backend/    # Express API, koneksi MySQL, dan algoritma XOR
frontend/   # HTML, CSS, dan JavaScript
database/  # File SQL
```

## Notes

- Jika konfigurasi `.env` diubah, pastikan `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, dan `DB_PASSWORD` sesuai dengan konfigurasi MySQL. Restart aplikasi setelah perubahan.
- Perubahan `MYSQL_ROOT_PASSWORD`, `DB_NAME`, `DB_USER`, atau `DB_PASSWORD` tidak otomatis memperbarui MySQL Docker yang sudah diinisialisasi. Sesuaikan konfigurasi MySQL secara manual atau reset database jika data tidak diperlukan.
- Jika `ENCRYPTION_KEY` diubah, data lama tidak dapat didekripsi dengan benar. Untuk mereset database Docker, jalankan perintah berikut, lalu restart aplikasi:

  ```bash
  docker compose down -v
  docker compose up -d
  ```

  **Perhatian:** Perintah tersebut menghapus seluruh data MySQL pada volume project. Untuk MySQL standalone, hapus data catatan dengan `TRUNCATE TABLE notes;` pada database yang sesuai jika hanya ingin mereset catatan.
