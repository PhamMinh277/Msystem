const SECRET_KEY = "msystem-local-storage-v1";

function xorCrypt(data: string, key: string): string {
  let result = "";
  for (let i = 0; i < data.length; i++) {
    result += String.fromCharCode(data.charCodeAt(i) ^ key.charCodeAt(i % key.length));
  }
  return result;
}

export function encryptLocal(plaintext: string): string {
  const xored = xorCrypt(plaintext, SECRET_KEY);
  return btoa(unescape(encodeURIComponent(xored)));
}

export function decryptLocal(ciphertext: string): string | null {
  try {
    const decoded = decodeURIComponent(escape(atob(ciphertext)));
    return xorCrypt(decoded, SECRET_KEY);
  } catch {
    return null;
  }
}
