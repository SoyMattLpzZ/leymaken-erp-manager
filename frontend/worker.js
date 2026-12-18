const DEFAULT_API_ORIGIN = "https://erp-manager-api.leymaken.com";

export default {
  async fetch(request, env) {
    const origin = (env && env.API_ORIGIN) || DEFAULT_API_ORIGIN;
    const url = new URL(request.url);

    if (url.pathname.startsWith("/api/")) {
      const headers = new Headers(request.headers);
      headers.set("X-Forwarded-Host", url.host);
      headers.set("X-Forwarded-Proto", "https");
      headers.delete("host");

      const init = {
        method: request.method,
        headers,
        redirect: "manual",
      };
      if (request.method !== "GET" && request.method !== "HEAD") {
        init.body = request.body;
      }
      return fetch(`${origin}${url.pathname}${url.search}`, init);
    }

    return env.ASSETS.fetch(request);
  },
};
