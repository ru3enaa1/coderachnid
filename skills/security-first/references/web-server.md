# A web server's answers you didn't write

What a server, its framework and its reverse proxy send on paths your own code never
runs. From two Node and Fastify APIs, one behind Caddy, 2026-11 and 2026-12. Each was
found by an audit or a test against the running server, never by reading the config.
For a server on the user's own machine, also `local-web-app.md`.

## The framework answers first

- **Requests the framework rejects before routing skip every hook**: a broken `%` escape
  (400), a parameter over the length limit (414), a failing async constraint (500), and a
  503 while the server is closing. No auth check, no security headers, no log line; one
  copied the URL into the body. Repeat headers and logging in the framework's own error
  path (`frameworkErrors` in Fastify) and test each case without credentials.
- **A length error can enumerate routes**: an over-long parameter got 414 on a real route
  and 401 on a missing one, because the router checks the length only on routes with a
  parameter. Without a session, every unknown or malformed path must answer the same
  way: lift the router's limit and let each route's schema measure its parameters.
- **An error handler must never throw**: the framework's fallback then serializes
  `error.message` into the response. Keep the handler total: if logging fails, the fixed
  body still goes out.

## The proxy answers too

- **A reverse proxy's own responses ignore the site's header rules.** Caddy kept
  `Server: Caddy` on its own 404 and 413, on the automatic HTTP-to-HTTPS redirect and on
  requests for another host, added `Via` to what it proxied and `Alt-Svc: h3` to
  everything. Strip headers in the error handler as well, make the redirect yourself,
  and turn off what you don't serve. Check: a test against the proxy running, hitting
  its error pages and the redirect.
- **A body over the proxy's limit is refused by its `Content-Length`**, and sending the
  whole body anyway makes the client see `ECONNRESET` instead of the 413 about one time
  in five. A test sends the headers first and the body only if no answer arrives.
  `Expect: 100-continue` didn't help: the proxy sent two 100s and no 413.

## Development servers and policies

- **Vite's dev and preview servers allow CORS from local origins by default**: a page and
  everything proxied through it answered `Access-Control-Allow-Origin` to
  `http://localhost:9`. Set `cors: false` for both, and test it with Vite running.
- **A strict CSP without `'unsafe-eval'` reports a violation for a library's feature
  probe**: zod 4 tries `new Function` when it builds its first object schema, even though
  it catches the failure. Turn the probe off before any schema exists (`config({
  jitless: true })` as each page's first import) and test that it is the first import.

## Sessions and logs

- **A session cookie belongs to the browser, not to the tab.** A tab still showing user
  A's screen sent a request that stored A's key under user B, who had signed in from
  another tab. A request that saves something bound to the account the screen shows says
  which account, and the server compares it with the session inside the same transaction.
- **A log allowlist by pattern lets data through when the data fits the pattern**: a
  six-digit one-time code matched `^[A-Z0-9_]{1,40}$`, the pattern meant for error codes,
  and reached the technical log. Require a shape the data can't have (a five-character
  SQLSTATE, or a letter first), and test with a real code.
