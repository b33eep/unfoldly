import puppeteer from "puppeteer-core";

/** Starts the Chrome of this machine without a window. */
export function openChrome(args = []) {
  return puppeteer.launch({ channel: "chrome", headless: true, args: [...(process.platform === "darwin" ? ["--use-angle=metal"] : []), ...args] });
}
