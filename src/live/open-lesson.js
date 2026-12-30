import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { forgetConnection, saveConnection } from "./connection.js";
import { createLessonServer, readLesson } from "./lesson-server.js";
import { systemFor } from "../system.js";

function openBrowser(url, pageUrl) {
  execFile(...systemFor().browserCommand(url), (error) => {
    if (error) console.error(`Open this address in a browser: ${pageUrl}`);
  });
}

/** Serves a built page until it is closed, and returns its address. */
export async function openLesson(file, { showBrowser = true } = {}) {
  const html = await readFile(file, "utf8");
  const { server, key, pagePath, openingPath } = createLessonServer(html, {
    readPage: () => readFile(file, "utf8"),
    onGone: async () => {
      await forgetConnection(key);
      console.log("The page was closed.");
      server.closeAllConnections();
      server.close();
    },
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  const origin = `http://127.0.0.1:${port}`;
  const pageUrl = origin + pagePath;
  await saveConnection({ port, key, language: readLesson(html).language, file: resolve(file) });
  if (showBrowser) openBrowser(origin + openingPath, pageUrl);
  return pageUrl;
}
