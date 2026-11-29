use crate::error::AppError;
use chacha20poly1305::aead::{Aead, AeadCore, KeyInit, OsRng};
use chacha20poly1305::{XChaCha20Poly1305, XNonce};
use std::sync::OnceLock;

const MAGIC: &[u8; 4] = b"RSEC";
const SERVICE: &str = "RedString";
const ACCOUNT: &str = "master-key";

static KEY: OnceLock<Vec<u8>> = OnceLock::new();

pub fn key() -> Result<Vec<u8>, AppError> {
  if let Some(k) = KEY.get() {
    return Ok(k.clone());
  }
  let k = load_or_create_key()?;
  let _ = KEY.set(k.clone());
  Ok(k)
}

fn load_or_create_key() -> Result<Vec<u8>, AppError> {
  let entry = keyring::Entry::new(SERVICE, ACCOUNT).map_err(|e| AppError::Crypto(e.to_string()))?;
  match entry.get_password() {
    Ok(hex) => from_hex(&hex)
      .filter(|k| k.len() == 32)
      .ok_or_else(|| AppError::Invalid("stored master key is malformed".to_string())),
    Err(keyring::Error::NoEntry) => {
      let key = XChaCha20Poly1305::generate_key(&mut OsRng);
      entry.set_password(&to_hex(key.as_slice())).map_err(|e| AppError::Crypto(e.to_string()))?;
      Ok(key.to_vec())
    }
    Err(e) => Err(AppError::Crypto(e.to_string())),
  }
}

pub fn is_encrypted(data: &[u8]) -> bool {
  data.len() >= 4 && &data[..4] == MAGIC
}

pub fn encrypt(key: &[u8], plaintext: &[u8]) -> Result<Vec<u8>, AppError> {
  let cipher = XChaCha20Poly1305::new_from_slice(key).map_err(|e| AppError::Crypto(e.to_string()))?;
  let nonce = XChaCha20Poly1305::generate_nonce(&mut OsRng);
  let ct = cipher.encrypt(&nonce, plaintext).map_err(|_| AppError::Crypto("encryption failed".to_string()))?;
  let mut out = Vec::with_capacity(4 + 24 + ct.len());
  out.extend_from_slice(MAGIC);
  out.extend_from_slice(nonce.as_slice());
  out.extend_from_slice(&ct);
  Ok(out)
}

pub fn decrypt(key: &[u8], data: &[u8]) -> Result<Vec<u8>, AppError> {
  if !is_encrypted(data) || data.len() < 28 {
    return Err(AppError::Invalid("not an encrypted file".to_string()));
  }
  let cipher = XChaCha20Poly1305::new_from_slice(key).map_err(|e| AppError::Crypto(e.to_string()))?;
  let nonce = XNonce::from_slice(&data[4..28]);
  cipher.decrypt(nonce, &data[28..]).map_err(|_| AppError::Crypto("decryption failed".to_string()))
}

fn to_hex(b: &[u8]) -> String {
  use std::fmt::Write as _;
  let mut s = String::with_capacity(b.len() * 2);
  for x in b {
    let _ = write!(s, "{x:02x}");
  }
  s
}

fn from_hex(s: &str) -> Option<Vec<u8>> {
  let bytes = s.as_bytes();
  if !bytes.len().is_multiple_of(2) {
    return None;
  }
  let (pairs, _) = bytes.as_chunks::<2>();
  pairs
    .iter()
    .map(|&[hi, lo]| {
      let hi = char::from(hi).to_digit(16)?;
      let lo = char::from(lo).to_digit(16)?;
      u8::try_from(hi * 16 + lo).ok()
    })
    .collect()
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn encrypt_roundtrip_and_tamper() {
    let key = [7u8; 32];
    let msg = br#"{"user":"root","pass":"hunter2"}"#;
    let enc = encrypt(&key, msg).unwrap();
    assert!(is_encrypted(&enc));
    assert_eq!(decrypt(&key, &enc).unwrap(), msg);
    assert!(decrypt(&[8u8; 32], &enc).is_err());
    let mut bad = enc.clone();
    *bad.last_mut().unwrap() ^= 1;
    assert!(decrypt(&key, &bad).is_err());
    assert!(!is_encrypted(msg));
  }

  #[test]
  fn hex_roundtrip() {
    let b = [0u8, 15, 16, 255, 42];
    assert_eq!(from_hex(&to_hex(&b)).unwrap(), b);
    assert!(from_hex("zz").is_none());
    assert!(from_hex("abc").is_none());
    // A multi-byte value must not panic the str slicer
    assert!(from_hex("💀").is_none());
  }
}
