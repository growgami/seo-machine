import { createHmac, timingSafeEqual } from "crypto";

const SIGNATURE_MAX_AGE_SECONDS = 300;

export function verifySignature(
  payload: Buffer | string,
  signatureHeader: string,
  secret: string,
  maxAgeSeconds: number = SIGNATURE_MAX_AGE_SECONDS,
): [boolean, string] {
  const parts: Record<string, string> = {};
  for (const item of signatureHeader.split(",")) {
    const eqIdx = item.indexOf("=");
    if (eqIdx > 0) {
      parts[item.substring(0, eqIdx).trim()] = item.substring(eqIdx + 1).trim();
    }
  }

  const timestampStr = parts.t;
  const providedSig = parts.v1;

  if (!timestampStr || !providedSig) {
    return [false, "Invalid signature format"];
  }

  const timestamp = Number.parseInt(timestampStr, 10);
  if (Number.isNaN(timestamp)) {
    return [false, "Invalid timestamp in signature"];
  }

  const age = Math.abs(Date.now() / 1000 - timestamp);
  if (age > maxAgeSeconds) {
    return [false, `Signature expired: ${Math.floor(age)}s old (max ${maxAgeSeconds}s)`];
  }

  const signedContent = Buffer.concat([
    Buffer.from(`${timestampStr}.`),
    typeof payload === "string" ? Buffer.from(payload) : payload,
  ]);
  const expectedSig = createHmac("sha256", secret).update(signedContent).digest("hex");

  try {
    if (!timingSafeEqual(Buffer.from(expectedSig), Buffer.from(providedSig))) {
      return [false, "Signature mismatch"];
    }
  } catch {
    return [false, "Signature mismatch"];
  }

  return [true, "ok"];
}
