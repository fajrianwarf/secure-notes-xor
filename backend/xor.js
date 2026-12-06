function xor(data, key) {
  const keyBytes = Buffer.from(key, 'utf8');
  if (keyBytes.length === 0) throw new Error('Encryption key cannot be empty');

  const result = Buffer.alloc(data.length);
  for (let i = 0; i < data.length; i++) {
    result[i] = data[i] ^ keyBytes[i % keyBytes.length];
  }
  return result;
}

function encrypt(text, key) {
  return xor(Buffer.from(text, 'utf8'), key).toString('hex');
}

function decrypt(ciphertext, key) {
  if (!/^(?:[0-9a-f]{2})*$/i.test(ciphertext)) {
    throw new Error('Invalid ciphertext');
  }
  return xor(Buffer.from(ciphertext, 'hex'), key).toString('utf8');
}

module.exports = { encrypt, decrypt };
