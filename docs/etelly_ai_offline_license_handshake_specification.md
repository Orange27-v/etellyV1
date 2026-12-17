# Etelly AI — Offline License Handshake Specification

## Overview

The **offline license handshake** allows Etelly AI to issue credit allocations, token limits, and expiration dates without requiring a constant connection to an external database or validation server. 

Instead of "phoning home" to verify a key, the system uses **asymmetric cryptography (RSA/Ed25519)**. You hold a **Private Key** to sign license payloads, and the desktop application embeds the matching **Public Key** to verify them locally.

---

## The Two Keys

1. **Private Key (Master Seal — Kept Offline/With You):**
   * Stored safely on your machine or admin tool.
   * Never shipped inside the desktop application.
   * Used to cryptographically sign a user's license payload (credits, expiry date, machine ID).

2. **Public Key (Verifier — Embedded in the Desktop App):**
   * Shipped inside the C#/.NET application.
   * Can only *verify* signatures created by your Private Key—it cannot generate new valid licenses.

---

## Step-by-Step Handshake Flow

### Phase 1: License Generation (Admin Side — You)
When a user reaches out to purchase or renew a plan (e.g., Starter or Standard):

1. **Collect Details:** Gather the user's identifier (e.g., email or hardware/machine fingerprint), purchased credit amount, and expiration window.
2. **Create the Payload:** Format these rules into a clean JSON object:
   ```json
   {
     "user_id": "candidate_014",
     "credits": 15000,
     "valid_from": "2026-12-17T00:00:00Z",
     "expires_at": "2027-01-17T23:59:59Z",
     "machine_id": "HWID-A94F-22C1"
   }
   ```
3. **Hash & Sign:** Compute a cryptographic hash (SHA-256) of the JSON payload, then sign that hash using your **Private Key**.
4. **Bundle the License Key:** Base64-encode both the JSON payload and the signature into a single copy-pasteable license string:
   ```text
   <Base64(Payload)>.<Base64(Signature)>
   ```
5. **Deliver:** Send the string directly to the user.

---

### Phase 2: Offline Verification (Client Side — User's PC)
When the user pastes the license key into Etelly AI:

1. **Split the Key:** The app splits the string at the `.` into two parts: `Payload` and `Signature`.
2. **Hash the Received Payload:** The app locally computes a fresh SHA-256 hash of the `Payload`.
3. **Verify the Signature:** Using the embedded **Public Key**, the app checks whether the `Signature` legitimately matches the `Payload` hash.
   * **If invalid (tampered or forged):** The app immediately rejects the key.
   * **If valid:** The app knows for a fact that the payload came from you and has not been altered by even a single character.
4. **Enforce Rules Locally:**
   * **Machine Binding:** Confirm `machine_id` matches the user's current PC hardware ID (prevents key sharing).
   * **Date Window:** Check that the system clock falls between `valid_from` and `expires_at`.
   * **Apply Credits:** Write the verified credit balance and expiry date into local encrypted storage so the app can meter Deepgram STT and LLM tokens.

---

## Hybrid Option: Bridging Online & Offline

Even though license **activation and expiry verification** work 100% offline, Etelly AI still requires internet access for **Deepgram live STT** and **LLM inference**:
* **Offline Handshake Benefit:** You eliminate external database infrastructure, user-account auth servers, and subscription webhooks. Every renewal simply happens when a user contacts you for a new signed key.
* **Local Anti-Rollback Guard:** To stop users from setting their Windows clock backward to extend `expires_at`, record the last-seen UTC timestamp in local encrypted storage and reject startup if the current clock is earlier than the last-seen timestamp.

---

## Security Hardening Recommendations

Because verification happens locally on the user's machine, harden the C#/.NET binary against tampering:

* **Native AOT Compilation:** Compile the .NET app to native machine code rather than raw IL bytecode to make decompilation significantly harder.
* **Obfuscation:** Use an obfuscator (such as Dotfuscator or ConfuserEx) on the license verification module.
* **Anti-Tamper Checks:** Verify binary integrity at startup to detect patched validation checks.