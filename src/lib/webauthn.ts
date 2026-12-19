function base64UrlToBytes(input: string): Uint8Array {
  const pad = "=".repeat((4 - (input.length % 4)) % 4);
  const b64 = (input + pad).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(b64);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

function bytesToBase64Url(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function isWebAuthnSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.PublicKeyCredential !== "undefined" &&
    Boolean(navigator.credentials?.create) &&
    Boolean(navigator.credentials?.get)
  );
}

function humanizePasskeyError(err: unknown): string {
  const name = err instanceof DOMException ? err.name : "";
  if (name === "SecurityError" || name === "NotAllowedError") {
    return "Passkey prompt was cancelled or blocked by this browser/frame. Try opening Operon Connect in its own standalone tab.";
  }
  if (name === "NotSupportedError") {
    return "This device or browser does not support the requested passkey type.";
  }
  if (name === "InvalidStateError") {
    return "This passkey is already registered on your account.";
  }
  return err instanceof Error ? err.message : "Passkey operation failed.";
}

export async function registerPasskeyFlow(label: string): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!isWebAuthnSupported()) {
    return { ok: false, error: "Passkeys are not supported in this browser." };
  }

  try {
    const optResp = await fetch("/api/auth/passkey/register/options", { method: "POST" });
    const opts = (await optResp.json()) as {
      error?: string;
      challenge: string;
      rp: { name: string; id: string };
      user: { id: string; name: string; displayName: string };
      pubKeyCredParams: PublicKeyCredentialParameters[];
      excludeCredentials?: Array<{ id: string; type: "public-key"; transports?: AuthenticatorTransport[] }>;
      authenticatorSelection?: AuthenticatorSelectionCriteria;
      timeout?: number;
      attestation?: AttestationConveyancePreference;
    };
    if (!optResp.ok) return { ok: false, error: opts.error || "Could not start passkey setup." };

    const cred = (await navigator.credentials.create({
      publicKey: {
        challenge: base64UrlToBytes(opts.challenge) as BufferSource,
        rp: opts.rp,
        user: {
          id: base64UrlToBytes(opts.user.id) as BufferSource,
          name: opts.user.name,
          displayName: opts.user.displayName,
        },
        pubKeyCredParams: opts.pubKeyCredParams,
        excludeCredentials: (opts.excludeCredentials || []).map((c) => ({
          id: base64UrlToBytes(c.id) as BufferSource,
          type: c.type,
          transports: c.transports,
        })),
        authenticatorSelection: opts.authenticatorSelection,
        timeout: opts.timeout,
        attestation: opts.attestation,
      },
    })) as PublicKeyCredential | null;

    if (!cred) return { ok: false, error: "No passkey credential returned." };
    const response = cred.response as AuthenticatorAttestationResponse;
    const spkiBuf = response.getPublicKey?.();
    if (!spkiBuf) {
      return { ok: false, error: "Browser did not expose public key export (SPKI)." };
    }
    const alg = response.getPublicKeyAlgorithm?.() ?? -7;
    const transports = response.getTransports?.() ?? [];

    const verifyResp = await fetch("/api/auth/passkey/register/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        credentialId: bytesToBase64Url(cred.rawId),
        clientDataJSON: bytesToBase64Url(response.clientDataJSON),
        publicKeySpki: bytesToBase64Url(spkiBuf),
        alg,
        transports,
        label: label.trim() || "Passkey",
      }),
    });
    const result = (await verifyResp.json()) as { error?: string };
    if (!verifyResp.ok) return { ok: false, error: result.error || "Passkey verification failed." };
    return { ok: true };
  } catch (err) {
    return { ok: false, error: humanizePasskeyError(err) };
  }
}

export async function loginWithPasskeyFlow(): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!isWebAuthnSupported()) {
    return { ok: false, error: "Passkeys are not supported in this browser." };
  }

  try {
    const optResp = await fetch("/api/auth/passkey/login/options", { method: "POST" });
    const opts = (await optResp.json()) as {
      error?: string;
      challenge: string;
      rpId: string;
      timeout?: number;
      userVerification?: UserVerificationRequirement;
    };
    if (!optResp.ok) return { ok: false, error: opts.error || "Could not start passkey sign-in." };

    const cred = (await navigator.credentials.get({
      publicKey: {
        challenge: base64UrlToBytes(opts.challenge) as BufferSource,
        rpId: opts.rpId,
        timeout: opts.timeout,
        userVerification: opts.userVerification,
      },
    })) as PublicKeyCredential | null;

    if (!cred) return { ok: false, error: "No passkey selected." };
    const response = cred.response as AuthenticatorAssertionResponse;

    const verifyResp = await fetch("/api/auth/passkey/login/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        credentialId: bytesToBase64Url(cred.rawId),
        authenticatorData: bytesToBase64Url(response.authenticatorData),
        clientDataJSON: bytesToBase64Url(response.clientDataJSON),
        signature: bytesToBase64Url(response.signature),
      }),
    });
    const result = (await verifyResp.json()) as { error?: string };
    if (!verifyResp.ok) return { ok: false, error: result.error || "Passkey sign-in failed." };
    return { ok: true };
  } catch (err) {
    return { ok: false, error: humanizePasskeyError(err) };
  }
}
