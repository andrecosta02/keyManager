import crypto from 'node:crypto';

export const KDF = { N: 2 ** 17, r: 8, p: 1 };

export const random = (n = 32) => crypto.randomBytes(n);

export function deriveFromPassword(password, salt, { N, r, p } = KDF) {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password.normalize('NFKC'), salt, 32, { N, r, p, maxmem: 256 * 1024 * 1024 },
      (err, key) => (err ? reject(err) : resolve(key)));
  });
}

export const deriveFromPrf = (prfOutput, salt) =>
  Buffer.from(crypto.hkdfSync('sha256', prfOutput, salt, 'keymanager-hello', 32));

// AES-256-GCM: cifra e autentica; "aad" impede trocar um bloco cifrado de lugar.
export function seal(key, plaintext, aad) {
  const iv = random(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from(aad));
  const ct = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  return { iv: iv.toString('base64'), tag: cipher.getAuthTag().toString('base64'), ct: ct.toString('base64') };
}

export function open(key, box, aad) {
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(box.iv, 'base64'), { authTagLength: 16 });
  decipher.setAAD(Buffer.from(aad));
  decipher.setAuthTag(Buffer.from(box.tag, 'base64'));
  return Buffer.concat([decipher.update(Buffer.from(box.ct, 'base64')), decipher.final()]);
}
