import puppeteer from "puppeteer-core";
import { systemFor } from "./system.js";

// Without a graphics card Chrome draws in 3D only when it is told to use the processor. It calls that unsafe for foreign
// pages. Here it opens only lessons, whose code has already run on this machine.
const WITHOUT_GRAPHICS_CARD = "--enable-unsafe-swiftshader";

/** Starts the Chrome of this machine without a window. */
export function openChrome(args = []) {
  return puppeteer.launch({ channel: "chrome", headless: true, args: [WITHOUT_GRAPHICS_CARD, ...systemFor().chromeFlags, ...args] });
}
