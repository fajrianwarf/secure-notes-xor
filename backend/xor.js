// Melakukan operasi XOR pada setiap byte data menggunakan key.
// Jika key lebih pendek dari data, operator modulo (%) digunakan agar key dapat digunakan secara berulang.
// Fungsi ini digunakan untuk proses enkripsi dan dekripsi.
function xor(data, key) {
  const keyBytes = Buffer.from(key, 'utf8');
  if (keyBytes.length === 0) throw new Error('Encryption key cannot be empty');

  const result = Buffer.alloc(data.length);
  for (let i = 0; i < data.length; i++) {
    result[i] = data[i] ^ keyBytes[i % keyBytes.length];
  }
  return result;
}

// Mengubah plaintext menjadi byte UTF-8, kemudian melakukan XOR dengan key dan mengembalikan ciphertext dalam format HEX.
function encrypt(text, key) {
  return xor(Buffer.from(text, 'utf8'), key).toString('hex');
}

// Memvalidasi format HEX pada ciphertext, kemudian melakukan XOR menggunakan key yang sama untuk mengembalikan plaintext dalam UTF-8.
function decrypt(ciphertext, key) {
  if (!/^(?:[0-9a-f]{2})*$/i.test(ciphertext)) {
    throw new Error('Invalid ciphertext');
  }
  return xor(Buffer.from(ciphertext, 'hex'), key).toString('utf8');
}

module.exports = { encrypt, decrypt };
