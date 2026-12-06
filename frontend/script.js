const form = document.querySelector('#note-form');
const titleInput = document.querySelector('#title');
const contentInput = document.querySelector('#content');
const heading = document.querySelector('#form-heading');
const save = document.querySelector('#save');
const cancel = document.querySelector('#cancel');
const refresh = document.querySelector('#refresh');
const list = document.querySelector('#notes');
const template = document.querySelector('#note-template');
const toasts = document.querySelector('#toasts');
let editingId = null;
let busy = false;

async function request(url, options = {}) {
  const response = await fetch(url, options);
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.message || `Request gagal (${response.status}).`);
  }
  return response.status === 204 ? null : response.json();
}

// Toast ditampilkan pada bagian kanan bawah, tanpa library tambahan.
function showToast(title, message, type = 'success') {
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.setAttribute('role', type === 'error' ? 'alert' : 'status');
  toast.innerHTML = '<span class="toast-icon" aria-hidden="true"></span><div class="toast-body"><strong></strong><p></p></div><button type="button" class="toast-close" aria-label="Tutup notifikasi">×</button>';
  toast.querySelector('.toast-icon').textContent = type === 'error' ? '!' : '✓';
  toast.querySelector('strong').textContent = title;
  toast.querySelector('p').textContent = message;
  const timer = setTimeout(() => toast.remove(), type === 'error' ? 6500 : 4000);
  toast.querySelector('button').addEventListener('click', () => {
    clearTimeout(timer);
    toast.remove();
  });
  toasts.append(toast);
  if (toasts.children.length > 3) toasts.firstElementChild.remove();
}

function setBusy(value) {
  busy = value;
  for (const element of [titleInput, contentInput, save, cancel, refresh, ...list.querySelectorAll('button')]) {
    element.disabled = value;
  }
  list.setAttribute('aria-busy', String(value));
}

function updateCounter() {
  document.querySelector('#counter').textContent = `${contentInput.value.length} / 2000`;
}

function resetForm() {
  editingId = null;
  form.reset();
  heading.textContent = 'Tambah catatan';
  save.textContent = 'Simpan catatan';
  cancel.hidden = true;
  updateCounter();
}

function editNote(note) {
  if (busy) return;
  editingId = note.id;
  titleInput.value = note.title;
  contentInput.value = note.content;
  heading.textContent = 'Edit catatan';
  save.textContent = 'Simpan perubahan';
  cancel.hidden = false;
  updateCounter();
  titleInput.focus();
}

// Timestamp ISO dari backend diformat mengikuti zona waktu browser.
const dateFormat = new Intl.DateTimeFormat('id-ID', {
  day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
});
function displayTime(element, value) {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) {
    element.textContent = '—';
    return;
  }
  element.dateTime = date.toISOString();
  element.textContent = dateFormat.format(date);
  element.title = date.toLocaleString('id-ID');
}

async function deleteNote(note) {
  if (busy || !confirm('Hapus catatan ini?')) return;
  setBusy(true);
  try {
    await request(`/api/notes/${note.id}`, { method: 'DELETE' });
    if (editingId === note.id) resetForm();
    showToast('Catatan dihapus', 'Catatan berhasil dihapus dari database.');
    await loadNotes(false);
  } catch (error) {
    showToast('Gagal menghapus catatan', error.message, 'error');
  } finally {
    setBusy(false);
  }
}

async function loadNotes(notify = true) {
  try {
    const notes = await request('/api/notes');
    document.querySelector('#note-count').textContent = notes.length;
    list.replaceChildren();
    if (!notes.length) {
      list.innerHTML = '<div class="empty"><strong>Belum ada catatan</strong>Tambahkan catatan pertamamu melalui editor.</div>';
    }
    for (const note of notes) {
      const card = template.content.cloneNode(true);
      card.querySelector('.note-id').textContent = `#${note.id}`;
      // Gunakan textContent agar catatan tidak dieksekusi sebagai HTML.
      card.querySelector('.note-title').textContent = note.title;
      card.querySelector('.note-content').textContent = note.content;
      card.querySelector('.encrypted-title').textContent = note.encryptedTitle;
      card.querySelector('.encrypted-content').textContent = note.encryptedContent;
      displayTime(card.querySelector('.created-at'), note.createdAt);
      displayTime(card.querySelector('.updated-at'), note.updatedAt);
      card.querySelector('.open-decryption').addEventListener('click', () => openDecryption(note));
      card.querySelector('.edit').addEventListener('click', () => editNote(note));
      card.querySelector('.delete').addEventListener('click', () => deleteNote(note));
      list.append(card);
    }
    if (notify) showToast('Catatan dimuat', `${notes.length} catatan berhasil diambil dari database.`);
  } catch (error) {
    showToast('Gagal memuat catatan', error.message, 'error');
    if (!list.querySelector('.note-card')) {
      list.innerHTML = '<div class="empty"><strong>Catatan gagal dimuat</strong>Coba kembali menggunakan tombol Refresh.</div>';
    }
  }
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (busy) return;
  const id = editingId;
  const body = { title: titleInput.value, content: contentInput.value };
  setBusy(true);
  try {
    await request(id === null ? '/api/notes' : `/api/notes/${id}`, {
      method: id === null ? 'POST' : 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    resetForm();
    showToast(id === null ? 'Catatan disimpan' : 'Catatan diperbarui', 'Data berhasil dienkripsi dan disimpan ke database.');
    await loadNotes(false);
  } catch (error) {
    showToast(id === null ? 'Gagal menyimpan catatan' : 'Gagal memperbarui catatan', error.message, 'error');
  } finally {
    setBusy(false);
  }
});

async function refreshNotes() {
  if (busy) return;
  setBusy(true);
  try { await loadNotes(); }
  finally { setBusy(false); }
}

cancel.addEventListener('click', resetForm);
contentInput.addEventListener('input', updateCounter);
refresh.addEventListener('click', refreshNotes);
refreshNotes();

// Visualisasi ini hanya untuk demo. CRUD tetap melakukan XOR di backend.
const demo = document.querySelector('#decryption-dialog');
const demoBody = document.querySelector('#demo-body');
const demoStatus = document.querySelector('#demo-status');
const pageSize = 16;
let demoNote, demoKey, demoPage = 0, demoData;
let demoRequest = 0;
const hex = value => value.toString(16).padStart(2, '0').toUpperCase();
const binary = value => value.toString(2).padStart(8, '0');

function getDecryptionSteps(ciphertext, key) {
  if (!/^(?:[0-9a-f]{2})*$/i.test(ciphertext)) throw new Error('Ciphertext tidak valid.');
  const cipher = Uint8Array.from(ciphertext.match(/../g) || [], value => parseInt(value, 16));
  const keyBytes = new TextEncoder().encode(key);
  if (!keyBytes.length) throw new Error('Key tidak boleh kosong.');
  const stream = cipher.map((_, i) => keyBytes[i % keyBytes.length]);
  const result = cipher.map((byte, i) => byte ^ stream[i]);
  const plaintext = new TextDecoder('utf-8', { ignoreBOM: true }).decode(result);
  const characters = [];
  // Petakan karakter ke posisi byte UTF-8. Byte lanjutan diberi penanda.
  try {
    new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(result);
    for (const char of plaintext) {
      const size = new TextEncoder().encode(char).length;
      characters.push(char === ' ' ? '␣' : char === '\n' ? '\\n' : char === '\t' ? '\\t' : char === '\r' ? '\\r' : char);
      for (let i = 1; i < size; i++) characters.push('↳');
    }
  } catch {
    // Key yang salah dapat menghasilkan byte yang bukan UTF-8 valid.
    characters.push(...Array(result.length).fill('—'));
  }
  return { cipher, stream, result, plaintext, characters };
}

function byteCell(byte, type, cipherByte) {
  const cell = document.createElement('td');
  cell.className = `demo-byte ${type}`;
  const value = document.createElement('strong');
  value.textContent = hex(byte);
  const bits = document.createElement('span');
  bits.className = 'byte-bits';
  const inputBits = cipherByte === undefined ? '' : binary(cipherByte);
  for (const [i, bit] of [...binary(byte)].entries()) {
    const digit = document.createElement('span');
    digit.textContent = bit;
    if (inputBits) digit.className = bit === inputBits[i] ? 'bit unchanged' : 'bit changed';
    bits.append(digit);
  }
  cell.append(value, bits);
  return cell;
}

function renderDemoPage() {
  const { cipher, stream, result, characters } = demoData;
  const start = demoPage * pageSize;
  const end = Math.min(start + pageSize, cipher.length);
  const rows = document.querySelector('#demo-rows');
  rows.replaceChildren();
  for (let i = start; i < end; i++) {
    const row = document.createElement('tr');
    const index = document.createElement('td');
    index.textContent = i + 1;
    const character = document.createElement('td');
    character.className = 'demo-character';
    character.textContent = characters[i] || '—';
    row.append(index, byteCell(cipher[i], 'cipher-byte'), byteCell(stream[i], 'key-byte'), byteCell(result[i], 'result-byte', cipher[i]), character);
    rows.append(row);
  }
  document.querySelector('#demo-page-info').textContent = cipher.length ? `Byte ${start + 1}–${end} dari ${cipher.length}` : 'Tidak ada byte';
  document.querySelector('#demo-prev').disabled = demoPage === 0;
  document.querySelector('#demo-next').disabled = end >= cipher.length;
}

function selectDemoField(field) {
  demoPage = 0;
  const ciphertext = field === 'title' ? demoNote.encryptedTitle : demoNote.encryptedContent;
  demoData = getDecryptionSteps(ciphertext, demoKey);
  document.querySelector('#demo-title').setAttribute('aria-pressed', String(field === 'title'));
  document.querySelector('#demo-content').setAttribute('aria-pressed', String(field === 'content'));
  document.querySelector('#demo-cipher').textContent = Array.from(demoData.cipher, hex).join(' ');
  document.querySelector('#demo-stream').textContent = Array.from(demoData.stream, hex).join(' ');
  document.querySelector('#demo-plain').textContent = demoData.plaintext;
  renderDemoPage();
}

async function openDecryption(note) {
  const requestId = ++demoRequest;
  demoNote = note;
  demoKey = null;
  document.querySelector('#demo-note').textContent = `Catatan #${note.id} · ${note.title}`;
  demoStatus.textContent = 'Memuat key...';
  demoStatus.hidden = false;
  demoBody.hidden = true;
  demo.showModal();
  try {
    const data = await request('/api/demo/key', { cache: 'no-store' });
    if (requestId !== demoRequest || !demo.open) return;
    demoKey = data.key;
    if (typeof demoKey !== 'string' || !demoKey) throw new Error('Key tidak tersedia.');
    document.querySelector('#demo-key').textContent = demoKey;
    selectDemoField('title');
    demoStatus.hidden = true;
    demoBody.hidden = false;
  } catch (error) {
    if (requestId !== demoRequest || !demo.open) return;
    demoStatus.textContent = 'Gagal memuat simulasi. Tutup dan coba lagi.';
    showToast('Gagal memuat dekripsi', error.message, 'error');
  }
}

document.querySelector('#close-demo').addEventListener('click', () => demo.close());
demo.addEventListener('close', () => {
  demoRequest++;
  demoKey = null;
  demoData = null;
  demoNote = null;
  for (const id of ['demo-key', 'demo-cipher', 'demo-stream', 'demo-plain', 'demo-rows']) {
    document.getElementById(id).replaceChildren();
  }
});
document.querySelector('#demo-title').addEventListener('click', () => selectDemoField('title'));
document.querySelector('#demo-content').addEventListener('click', () => selectDemoField('content'));
document.querySelector('#demo-prev').addEventListener('click', () => { if (demoPage > 0) { demoPage--; renderDemoPage(); } });
document.querySelector('#demo-next').addEventListener('click', () => { if ((demoPage + 1) * pageSize < demoData.cipher.length) { demoPage++; renderDemoPage(); } });
