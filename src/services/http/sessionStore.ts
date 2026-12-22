import * as Keychain from 'react-native-keychain';

const SERVICE = 'com.smaxpro.refresh';
const ACCOUNT = 'refresh';

export async function saveRefreshToken(token: string) {
  await Keychain.setGenericPassword(ACCOUNT, token, {
    service: SERVICE,
    accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
}

export async function readRefreshToken() {
  try {
    const stored = await Keychain.getGenericPassword({ service: SERVICE });
    if (!stored || !stored.password) return null;
    return stored.password;
  } catch {
    return null;
  }
}

export async function clearRefreshToken() {
  try {
    await Keychain.resetGenericPassword({ service: SERVICE });
  } catch {
    // A missing keychain entry is already a cleared session.
  }
}
