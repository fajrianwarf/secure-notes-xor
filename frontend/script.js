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
