// Chrome for as long as the check looks at something, and a folder for the pages it opens there.
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openChrome } from "../chrome.js";

// Without a graphics card Chrome never finishes a picture of a tab that lies behind another one.
export const IN_ITS_OWN_WINDOW = { type: "window" };

/** Gives `use` a folder for pages and a way to open Chrome, and clears both away. */
export async function withChromeAndFolder(use) {
  const pageFolder = await mkdtemp(join(tmpdir(), "unfoldly-look-"));
  let browser;
  try {
    return await use(pageFolder, async () => (browser = await openChrome()));
  } finally {
    await browser?.close();
    await rm(pageFolder, { recursive: true, force: true });
  }
}
