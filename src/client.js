import { URL } from "url";
import https from "https";
import { resolve } from "path";
import { createWriteStream, writeFileSync } from "fs";

export async function makeRequest(options) {
  const { method, url, headers, data, timeout, followRedirects, insecure, outputFile, download, cookie, cookieJar } = options;

  const startTime = performance.now();

  const agent = insecure
    ? new https.Agent({ rejectUnauthorized: false })
    : undefined;

  const fetchOptions = {
    method,
    headers: Object.entries(headers || {}).reduce((acc, [k, v]) => {
      acc[k] = v;
      return acc;
    }, {}),
    redirect: followRedirects ? "follow" : "manual",
    signal: timeout ? AbortSignal.timeout(timeout) : undefined,
    agent,
  };

  // Handle cookies
  if (cookie) {
    fetchOptions.headers["Cookie"] = cookie;
  } else if (cookieJar) {
    const { loadCookies } = await import("./cookies.js");
    try {
      const domain = new URL(url).hostname;
      const jar = loadCookies(cookieJar);
      const domainCookies = jar[domain];
      if (domainCookies) {
        const cookieStr = Object.entries(domainCookies)
          .map(([k, v]) => `${k}=${v}`)
          .join("; ");
        if (cookieStr) fetchOptions.headers["Cookie"] = cookieStr;
      }
    } catch { /* ignore cookie load errors */ }
  }

  if (data && !["GET", "HEAD"].includes(method)) {
    fetchOptions.body = data;
  }

  let response;
  let body;
  let error;

  try {
    const ttfbStart = performance.now();
    response = await fetch(url, fetchOptions);
    const ttfbEnd = performance.now();

    const resHeaders = {};
    for (const [key, val] of response.headers.entries()) {
      resHeaders[key] = val;
    }

    // Handle Set-Cookie from response
    if (cookieJar) {
      try {
        const setCookie = response.headers.getSetCookie?.() || [];
        if (setCookie.length > 0) {
          const { loadCookies, saveCookies, mergeCookies } = await import("./cookies.js");
          const domain = new URL(url).hostname;
          const jar = loadCookies(cookieJar);
          const merged = mergeCookies(domain, setCookie, jar);
          saveCookies(merged, cookieJar);
        }
      } catch { /* ignore cookie save errors */ }
    }

    if (download && outputFile) {
      const dest = createWriteStream(resolve(outputFile));
      await new Promise((res, rej) => {
        response.body.pipe(dest);
        response.body.on("error", rej);
        dest.on("finish", res);
      });
      body = `(saved to ${outputFile})`;
    } else if (outputFile) {
      body = await response.text();
      writeFileSync(resolve(outputFile), body);
      body = `(saved to ${outputFile})`;
    } else {
      body = await response.text();
    }

    const totalEnd = performance.now();
    const totalDuration = totalEnd - startTime;
    const ttfbDuration = ttfbEnd - ttfbStart;
    const downloadDuration = totalEnd - ttfbEnd;

    return {
      request: { method, url, headers, body: data },
      response: {
        status: response.status,
        statusText: response.statusText,
        headers: resHeaders,
        body,
      },
      timing: {
        ttfb: Math.round(ttfbDuration * 10) / 10,
        download: Math.round(downloadDuration * 10) / 10,
        total: Math.round(totalDuration * 10) / 10,
      },
    };
  } catch (err) {
    const totalEnd = performance.now();
    const isTimeout = err.name === "AbortError" || err.code === "ETIMEDOUT" || err.code === "ECONNABORTED";
    return {
      request: { method, url, headers, body: data },
      response: {
        status: 0,
        statusText: isTimeout ? "Timeout" : "Connection Error",
        headers: {},
        body: err.message,
      },
      timing: {
        ttfb: 0,
        download: 0,
        total: Math.round((totalEnd - startTime) * 10) / 10,
      },
    };
  }
}
