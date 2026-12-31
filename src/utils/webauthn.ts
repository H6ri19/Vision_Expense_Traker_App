import { api } from '../services/api';
import { AuthUser } from '../types';

function bufferToBase64url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64urlToBuffer(base64url: string): ArrayBuffer {
  const padding = '='.repeat((4 - (base64url.length % 4)) % 4);
  const base64 = (base64url + padding).replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export async function isFingerprintSupported(): Promise<boolean> {
  if (
    typeof window === 'undefined' ||
    !window.PublicKeyCredential ||
    !navigator.credentials
  ) {
    return false;
  }
  try {
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

export async function enrollFingerprint(deviceName = 'This Device Fingerprint') {
  const supported = await isFingerprintSupported();
  if (!supported) {
    throw new Error(
      'No built-in fingerprint / biometric sensor detected on this device or browser. Try Chrome/Edge on Windows Hello, macOS Touch ID, or an Android/iOS phone.'
    );
  }

  const { options } = await api.webauthnRegisterOptions();
  const opts = options as Record<string, unknown>;
  const user = opts.user as Record<string, unknown>;
  const exclude = (opts.excludeCredentials as Array<Record<string, unknown>> | undefined) ?? [];

  const publicKey: PublicKeyCredentialCreationOptions = {
    challenge: base64urlToBuffer(String(opts.challenge)),
    rp: opts.rp as PublicKeyCredentialRpEntity,
    user: {
      id: base64urlToBuffer(String(user.id)),
      name: String(user.name),
      displayName: String(user.displayName),
    },
    pubKeyCredParams: opts.pubKeyCredParams as PublicKeyCredentialParameters[],
    timeout: (opts.timeout as number) ?? 60000,
    attestation: (opts.attestation as AttestationConveyancePreference) ?? 'none',
    authenticatorSelection: opts.authenticatorSelection as AuthenticatorSelectionCriteria,
    excludeCredentials: exclude.map((c) => ({
      id: base64urlToBuffer(String(c.id)),
      type: 'public-key' as const,
      transports: c.transports as AuthenticatorTransport[] | undefined,
    })),
  };

  const cred = (await navigator.credentials.create({ publicKey })) as PublicKeyCredential | null;
  if (!cred) {
    throw new Error('Fingerprint registration was cancelled.');
  }

  const response = cred.response as AuthenticatorAttestationResponse;
  const serialized = {
    id: cred.id,
    rawId: bufferToBase64url(cred.rawId),
    type: cred.type,
    response: {
      clientDataJSON: bufferToBase64url(response.clientDataJSON),
      attestationObject: bufferToBase64url(response.attestationObject),
      transports:
        typeof response.getTransports === 'function' ? response.getTransports() : [],
    },
  };

  return api.webauthnRegisterVerify(serialized, deviceName);
}

export async function loginWithFingerprint(
  email?: string
): Promise<{ token: string; user: AuthUser }> {
  const supported = await isFingerprintSupported();
  if (!supported) {
    throw new Error(
      'Biometric fingerprint login is unavailable on this browser/device. Please sign in with your email and password.'
    );
  }

  const { challengeId, options } = await api.webauthnLoginOptions(email);
  const opts = options as Record<string, unknown>;
  const allow = (opts.allowCredentials as Array<Record<string, unknown>> | undefined) ?? [];

  const publicKey: PublicKeyCredentialRequestOptions = {
    challenge: base64urlToBuffer(String(opts.challenge)),
    rpId: opts.rpId as string | undefined,
    timeout: (opts.timeout as number) ?? 60000,
    userVerification: (opts.userVerification as UserVerificationRequirement) ?? 'preferred',
    allowCredentials:
      allow.length > 0
        ? allow.map((c) => ({
            id: base64urlToBuffer(String(c.id)),
            type: 'public-key' as const,
            transports: c.transports as AuthenticatorTransport[] | undefined,
          }))
        : undefined,
  };

  const assertion = (await navigator.credentials.get({ publicKey })) as PublicKeyCredential | null;
  if (!assertion) {
    throw new Error('Fingerprint prompt was cancelled.');
  }

  const response = assertion.response as AuthenticatorAssertionResponse;
  const serialized = {
    id: assertion.id,
    rawId: bufferToBase64url(assertion.rawId),
    type: assertion.type,
    response: {
      clientDataJSON: bufferToBase64url(response.clientDataJSON),
      authenticatorData: bufferToBase64url(response.authenticatorData),
      signature: bufferToBase64url(response.signature),
      userHandle: response.userHandle ? bufferToBase64url(response.userHandle) : null,
    },
  };

  return api.webauthnLoginVerify(challengeId, serialized);
}
