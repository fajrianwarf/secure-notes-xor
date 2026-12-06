const form = document.querySelector('#note-form');
const titleInput = document.querySelector('#title');
const contentInput = document.querySelector('#content');
const heading = document.querySelector('#form-heading');
const save = document.querySelector('#save');
const cancel = document.querySelector('#cancel');
const status = document.querySelector('#status');
const list = document.querySelector('#notes');
const template = document.querySelector('#note-template');
let editingId = null;

async function request(url, options = {}) {
  const response = await fetch(url, options);
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.message || `Request gagal (${response.status}).`);
  }
  return response.status === 204 ? null : response.json();
}

function resetForm() {
  editingId = null;
  form.reset();
  heading.textContent = 'Tambah catatan';
  save.textContent = 'Simpan';
  cancel.hidden = true;
}

function editNote(note) {
  editingId = note.id;
  titleInput.value = note.title;
  contentInput.value = note.content;
  heading.textContent = 'Edit catatan';
  save.textContent = 'Update';
  cancel.hidden = false;
  status.textContent = '';
  titleInput.focus();
}

async function loadNotes() {
  const notes = await request('/api/notes');
  document.querySelector('#list-heading').textContent = `Daftar catatan (${notes.length})`;
  list.replaceChildren();
  if (!notes.length) {
    list.textContent = 'Belum ada catatan.';
    return;
  }
  for (const note of notes) {
    const card = template.content.cloneNode(true);
    // textContent menampilkan isi sebagai teks, bukan HTML.
    card.querySelector('.note-title').textContent = note.title;
    card.querySelector('.note-content').textContent = note.content;
    card.querySelector('.encrypted-title').textContent = note.encryptedTitle;
    card.querySelector('.encrypted-content').textContent = note.encryptedContent;
    card.querySelector('.edit').addEventListener('click', () => editNote(note));
    card.querySelector('.delete').addEventListener('click', async event => {
      if (!confirm('Hapus catatan ini?')) return;
      const button = event.currentTarget;
      button.disabled = true;
      try {
        await request(`/api/notes/${note.id}`, { method: 'DELETE' });
        if (editingId === note.id) resetForm();
        status.textContent = 'Catatan dihapus.';
        await loadNotes();
      } catch (error) {
        status.textContent = error.message;
      } finally {
        button.disabled = false;
      }
    });
    list.append(card);
  }
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  const id = editingId;
  save.disabled = true;
  cancel.disabled = true;
  try {
    await request(id === null ? '/api/notes' : `/api/notes/${id}`, {
      method: id === null ? 'POST' : 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: titleInput.value, content: contentInput.value })
    });
    resetForm();
    status.textContent = id === null ? 'Catatan disimpan.' : 'Catatan diperbarui.';
    await loadNotes();
  } catch (error) {
    status.textContent = error.message;
  } finally {
    save.disabled = false;
    cancel.disabled = false;
  }
});

cancel.addEventListener('click', resetForm);
loadNotes().catch(error => { status.textContent = error.message; });
