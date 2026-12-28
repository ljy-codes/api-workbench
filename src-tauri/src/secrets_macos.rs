//! A random installation key stays in the login Keychain; SQLite holds only
//! versioned AES-256-GCM ciphertext with an independent random nonce per value.
use aes_gcm::{
    aead::{rand_core::RngCore, Aead, AeadCore, KeyInit, OsRng},
    Aes256Gcm, Nonce,
};
use security_framework::passwords::{generic_password, set_generic_password, PasswordOptions};
use std::sync::Mutex;
use zeroize::Zeroizing;

// Native tests use their own Keychain item, separate from the app's data key.
const SERVICE: &str = if cfg!(test) {
    "local.apiworkbench.desktop.tests"
} else {
    "local.apiworkbench.desktop"
};
const ACCOUNT: &str = "workspace-encryption-key-v1";
const MAGIC: &[u8] = b"EnvDock-mac-v1\0";
static KEY_CACHE: Mutex<Option<Zeroizing<[u8; 32]>>> = Mutex::new(None);

fn decode_key_bytes(raw: Vec<u8>) -> Result<Zeroizing<[u8; 32]>, String> {
    let raw = Zeroizing::new(raw);
    if raw.len() != 32 {
        return Err("钥匙串加密密钥无效，未保存敏感值".into());
    }
    let mut key = Zeroizing::new([0_u8; 32]);
    key.copy_from_slice(&raw);
    Ok(key)
}

fn keychain_key_uncached(create: bool) -> Result<Zeroizing<[u8; 32]>, String> {
    match generic_password(PasswordOptions::new_generic_password(SERVICE, ACCOUNT)) {
        Ok(bytes) => decode_key_bytes(bytes),
        Err(error) if error.code() == -25300 && create => {
            let mut key = Zeroizing::new([0_u8; 32]);
            OsRng.fill_bytes(&mut *key);
            set_generic_password(SERVICE, ACCOUNT, &*key)
                .map_err(|_| "无法保存钥匙串密钥，未保存敏感值")?;
            Ok(key)
        }
        Err(_) => Err("无法读取钥匙串密钥，请解锁登录钥匙串；旧密文需原 Mac 用户密钥".into()),
    }
}

fn keychain_key(create: bool) -> Result<Zeroizing<[u8; 32]>, String> {
    let mut guard = KEY_CACHE.lock().map_err(|_| "钥匙串访问失败")?;
    if let Some(cached) = guard.as_ref() {
        return Ok(cached.clone());
    }
    let loaded = keychain_key_uncached(create)?;
    *guard = Some(loaded.clone());
    Ok(loaded)
}

#[cfg(not(test))]
fn refresh_keychain_key() -> Result<Zeroizing<[u8; 32]>, String> {
    let mut guard = KEY_CACHE.lock().map_err(|_| "钥匙串访问失败")?;
    *guard = None;
    let loaded = keychain_key_uncached(false)?;
    *guard = Some(loaded.clone());
    Ok(loaded)
}

#[cfg(test)]
const TEST_KEY: [u8; 32] = [0x42; 32];

fn storage_key(create: bool) -> Result<Zeroizing<[u8; 32]>, String> {
    #[cfg(test)]
    {
        let _ = create;
        return Ok(Zeroizing::new(TEST_KEY));
    }
    #[cfg(not(test))]
    keychain_key(create)
}

fn encrypt(value: &str, key: &[u8]) -> Result<Vec<u8>, String> {
    let cipher = Aes256Gcm::new_from_slice(key).map_err(|_| "加密密钥无效")?;
    let nonce = Aes256Gcm::generate_nonce(&mut OsRng);
    let encrypted = cipher
        .encrypt(&nonce, value.as_bytes())
        .map_err(|_| "敏感值加密失败")?;
    let mut result = MAGIC.to_vec();
    result.extend_from_slice(&nonce);
    result.extend(encrypted);
    Ok(result)
}

fn decrypt(bytes: &[u8], key: &[u8]) -> Result<String, String> {
    if !bytes.starts_with(MAGIC) || bytes.len() < MAGIC.len() + 12 + 16 {
        return Err("不支持的敏感值格式；Windows DPAPI 数据需重新输入".into());
    }
    let cipher = Aes256Gcm::new_from_slice(key).map_err(|_| "加密密钥无效")?;
    let offset = MAGIC.len();
    let plaintext = Zeroizing::new(
        cipher
            .decrypt(
                Nonce::from_slice(&bytes[offset..offset + 12]),
                &bytes[offset + 12..],
            )
            .map_err(|_| "敏感值解密失败，密钥不匹配或数据损坏")?,
    );
    std::str::from_utf8(&plaintext)
        .map(str::to_owned)
        .map_err(|_| "敏感值编码无效".into())
}

pub(super) fn protect(value: &str) -> Result<Vec<u8>, String> {
    encrypt(value, &*storage_key(true)?)
}

pub(super) fn unprotect(bytes: &[u8]) -> Result<String, String> {
    // Reject foreign/corrupt records before asking for Keychain access.
    if !bytes.starts_with(MAGIC) || bytes.len() < MAGIC.len() + 28 {
        return Err("不支持的敏感值格式；Windows DPAPI 数据需重新输入".into());
    }
    let key = storage_key(false)?;
    match decrypt(bytes, &*key) {
        Ok(plaintext) => Ok(plaintext),
        Err(error) => {
            #[cfg(not(test))]
            if let Ok(refreshed) = refresh_keychain_key() {
                if *refreshed != *key {
                    return decrypt(bytes, &*refreshed);
                }
            }
            Err(error)
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn roundtrip_randomization_and_tamper_detection() {
        let key = [42; 32];
        for value in ["", "Token-中文-secret-0123456789"] {
            let mut bytes = encrypt(value, &key).unwrap();
            assert_eq!(decrypt(&bytes, &key).unwrap(), value);
            assert_ne!(bytes, encrypt(value, &key).unwrap());
            assert!(decrypt(&bytes, &[43; 32]).is_err());
            let last = bytes.len() - 1;
            bytes[last] ^= 1;
            assert!(decrypt(&bytes, &key).is_err());
        }
        for invalid in [b"private-sensitive-material".as_slice(), MAGIC] {
            assert!(decrypt(invalid, &key).is_err());
        }
    }

    #[test]
    fn decode_key_bytes_enforces_exact_32_byte_length() {
        assert!(decode_key_bytes(vec![0; 31]).is_err());
        assert!(decode_key_bytes(vec![0; 33]).is_err());
        let decoded = decode_key_bytes(vec![7; 32]).unwrap();
        assert_eq!(*decoded, [7; 32]);
    }

    #[test]
    #[ignore = "requires login Keychain access; run explicitly on macOS"]
    fn login_keychain_roundtrip() {
        let value = "EnvDock Keychain 验证";
        let cipher = encrypt(value, &*keychain_key(true).unwrap()).unwrap();
        assert_eq!(decrypt(&cipher, &*keychain_key(false).unwrap()).unwrap(), value);
    }
}
