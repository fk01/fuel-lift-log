// A Google of our own for the tests: signs ID tokens with our key and answers the Worker's request for Google's public keys.
export const CID = "app.apps.googleusercontent.com";
const b64 = (x) => Buffer.from(typeof x === "string" ? x : new Uint8Array(x)).toString("base64url");
export const newKey = () => crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
export const publicKey = async (k, kid) => ({ ...(await crypto.subtle.exportKey("jwk", k.publicKey)), kid });
export const KEY = await newKey(), certs = { asked: 0, keys: [await publicKey(KEY, "k1")] };
const net = globalThis.fetch;
globalThis.fetch = async (u, o) => { if (String(u) !== "https://www.googleapis.com/oauth2/v3/certs") return net(u, o); certs.asked++; return new Response(JSON.stringify({ keys: certs.keys })); };
export async function token(claims = {}, { key = KEY, kid = "k1", alg = "RS256" } = {}) {
  const h = b64(JSON.stringify({ alg, kid })), p = b64(JSON.stringify({ iss: "https://accounts.google.com", aud: CID, exp: Date.now() / 1000 + 600, email_verified: true, ...claims }));
  return `${h}.${p}.${b64(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key.privateKey, Buffer.from(`${h}.${p}`)))}`;
}
