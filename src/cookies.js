import { readFileSync, writeFileSync, existsSync, mkdirSync } from "fs";
import { homedir } from "os";
import { join } from "path";

const COOKIE_DIR = join(homedir(), ".zcurl");
const DEFAULT_JAR = join(COOKIE_DIR, "cookies.json");

export function loadCookies(jarPath = DEFAULT_JAR) {
  if (!existsSync(jarPath)) return {};
  try {
    return JSON.parse(readFileSync(jarPath, "utf-8"));
  } catch {
    return {};
  }
}

export function saveCookies(cookies, jarPath = DEFAULT_JAR) {
  if (!existsSync(COOKIE_DIR)) {
    mkdirSync(COOKIE_DIR, { recursive: true });
  }
  writeFileSync(jarPath, JSON.stringify(cookies, null, 2));
}

export function parseCookieString(str) {
  if (!str) return {};
  return str.split(";").reduce((acc, part) => {
    const eqIdx = part.indexOf("=");
    if (eqIdx > 0) {
      acc[part.slice(0, eqIdx).trim()] = part.slice(eqIdx + 1).trim();
    }
    return acc;
  }, {});
}

export function mergeCookies(domain, setCookieHeaders, existing) {
  const updated = { ...(existing || {}) };
  if (!updated[domain]) updated[domain] = {};
  for (const header of setCookieHeaders) {
    const parsed = parseCookieString(header);
    Object.assign(updated[domain], parsed);
  }
  return updated;
}
