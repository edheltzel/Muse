/**
 * Usage: MUSE_SHARE_PASSWORD=... bun encrypt-page.ts <page.html> <locked.html>
 * Writes a page that holds only encrypted text and asks for the password in the browser.
 */
const ITERATIONS = 600_000;

const lockedPage = (data: string) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Protected page</title>
<style>
:root { color-scheme: light dark; --page: light-dark(#f3f1ea, #0d0d0c); --panel: light-dark(#fffefa, #1b1b19); --ink: light-dark(#121210, #eceadf); --edge: light-dark(#8a8678, #6d6a60); --bad: light-dark(#b42318, #f97066); }
* { box-sizing: border-box; }
body { min-height: 100dvh; margin: 0; padding: 24px; display: grid; place-items: center; background: var(--page); color: var(--ink); font: 16px/1.5 "Inter Tight", "Helvetica Neue", Arial, system-ui, sans-serif; }
form { width: min(24rem, 100%); display: grid; gap: 12px; }
h1 { margin: 0; font-size: 24px; line-height: 1.2; }
input, button { width: 100%; min-height: 44px; padding: 8px 12px; font: inherit; color: var(--ink); background: var(--panel); border: 1px solid var(--edge); border-radius: 2px; }
button { font-weight: 600; color: var(--page); background: var(--ink); border-color: var(--ink); cursor: pointer; }
button:disabled { cursor: progress; opacity: .7; }
:focus-visible { outline: 2px solid var(--ink); outline-offset: 2px; }
p { min-height: 1.5em; margin: 0; color: var(--bad); }
</style>
</head>
<body>
<form>
<h1>This page is protected</h1>
<label for="password">Password</label>
<input id="password" type="password" autocomplete="current-password" required autofocus aria-describedby="message">
<button>Open the page</button>
<p id="message" role="alert"></p>
</form>
<script>
const locked = ${data};
const bytes = text => Uint8Array.from(atob(text), letter => letter.charCodeAt(0));
const form = document.querySelector("form");
const message = document.querySelector("#message");
form.addEventListener("submit", async event => {
  event.preventDefault();
  const button = form.querySelector("button");
  const input = form.querySelector("input");
  message.textContent = "";
  button.disabled = true;
  button.textContent = "Opening";
  let html;
  try {
    const secret = await crypto.subtle.importKey("raw", new TextEncoder().encode(input.value.normalize("NFKC")), "PBKDF2", false, ["deriveKey"]);
    const key = await crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: bytes(locked.salt), iterations: locked.iterations }, secret, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    html = new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes(locked.iv) }, key, bytes(locked.text)));
  } catch {
    message.textContent = window.isSecureContext ? "That password is not right." : "This page only opens over https.";
    button.disabled = false;
    button.textContent = "Open the page";
    input.select();
    return;
  }
  document.open();
  document.write(html);
  document.close();
});
</script>
</body>
</html>
`;

export async function encryptPage(html: string, password: string): Promise<string> {
  if (!password.trim()) throw new Error("MUSE_SHARE_PASSWORD is empty. Set a password, or unset it to share the page without one.");
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const secret = await crypto.subtle.importKey("raw", new TextEncoder().encode(password.normalize("NFKC")), "PBKDF2", false, ["deriveKey"]);
  const key = await crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt, iterations: ITERATIONS }, secret, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
  const text = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(html));
  const base64 = (value: ArrayBuffer | Uint8Array) => Buffer.from(value as Uint8Array).toString("base64");
  return lockedPage(JSON.stringify({ iterations: ITERATIONS, salt: base64(salt), iv: base64(iv), text: base64(text) }));
}

if (import.meta.main) {
  const [from, to] = process.argv.slice(2);
  try {
    if (!from || !to) throw new Error("Usage: bun encrypt-page.ts <page.html> <locked.html>");
    await Bun.write(to, await encryptPage(await Bun.file(from).text(), process.env.MUSE_SHARE_PASSWORD ?? ""));
  } catch (error) {
    console.error(`Error: ${error instanceof Error ? error.message : error}`);
    process.exit(1);
  }
}
