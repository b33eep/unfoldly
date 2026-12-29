import { homedir } from "node:os";
import { join } from "node:path";

export const cacheFolder = () => process.env.UNFOLDLY_CACHE ?? join(homedir(), ".cache", "unfoldly");
