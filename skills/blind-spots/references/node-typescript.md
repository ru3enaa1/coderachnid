# Node, TypeScript, Vite and Vitest pitfalls

From two Node 24 projects with TypeScript, npm workspaces, Vite 8, Vitest 5 and Fastify 5,
2026-11 and 2026-12. Each one cost a red run, a wrong measurement or a test that passed
for the wrong reason.

## Packages and imports

- **A workspace package without `exports` can't be imported by its name** ("Failed to
  resolve entry for package"), and nobody notices until the first module imports another.
  Declare each entry (`"exports": { ".": "./src/index.ts" }`) and test that every entry
  points into the package's own `src`.
- **Two pages that import a package's whole entry put the union of what both use into
  the shared chunk.** One page went over its size budget only because the other page's
  imports reached the common chunk. Give a shared package narrow entries (`pkg/delivery`,
  `pkg/panel`) and let each page import only its own. Check: build all pages together, as
  the real build does, and measure each page's own chunks.
- **A `file:` URL built by hand passes on Windows and fails on Linux**: `` `file:///${path}` ``
  gives `file:///C:/…` on one and `file:////home/…` on the other. Build it with
  `pathToFileURL(path).href`.
- **Mutually referencing declarations can lose their inferred type** (TS7022 on three
  tables at once when one's config named another declared later). Annotate the return
  type of the callback that closes the loop.

## Environment and configuration

- **Vite's `loadEnv` expands `$` in values; `node --env-file` doesn't.** A secret with a
  `$` becomes two different secrets, one for the tests and one for the script that set
  it up. Keep generated secrets to letters, digits, `-` and `_`, and say so in the
  example env file.
- **Vitest sets `NODE_ENV=test`, and a Vite `build()` run inside a test inherits it**: React
  and JSX came out in development mode, and a bundle measured 159 KiB that weighs 95 KiB.
  Measure a build in a child process without `NODE_ENV` and the `VITEST*` variables.
- **An `input` passed to Vite's `build()` is merged with the config's, not replaced**, and
  a relative entry resolves from the working directory, not from `root`. To change the
  entries, use a plugin's `configResolved`; give entries as absolute paths.
- **A Vite dev server started in a test keeps writing its dependency cache after
  `close()`** (`deps_temp_*`), so deleting the cache folder failed with `ENOTEMPTY` under a
  loaded machine, and temp folders piled up. A dev server in a test that loads no modules
  runs without the optimizer (`optimizeDeps: { noDiscovery: true, include: [] }`), and the
  last test asserts the cache folder is empty.

## Vitest

- **A `--reporter` on the command line replaces the config's `reporters`**: with
  `--reporter=dot`, a check that fails on skipped tests stopped running and a skipped test
  exited 0. What must always run goes in a plugin (`configureVitest`), not only in the
  reporter list.
- **The `junit` reporter writes next to the config by default** (`.vitest/junit/…`
  appeared inside a test fixture folder). Give it `--outputFile.junit=` in a temp folder.
- **Coverage measures only the files some test loads, and an empty file counts as 0 of 0
  = 100 %.** A module with no tests at all showed green. List each module's code in
  `coverage.include` and test that the list covers every module.
- **The file-path case matters on Windows**: Vitest run from `c:\…` (lowercase drive, as
  the VS Code extension opens folders) loaded no test and failed every file with
  "Cannot read properties of undefined (reading 'config')"; from `C:\…` all passed. `cd` to
  the path with an uppercase drive letter first. Seen in two projects, 2026-11 and 2026-12.

## Node's runtime

- **`server.requestTimeout` set after the server is created doesn't cut a request while
  `headersTimeout` is larger**: Node computes `headersTimeout` at creation. A test that
  shortens one shortens both, and the product keeps its real values.
- **Web Crypto methods detached from `subtle` throw a `TypeError` about `this`.** A test
  of "the private key can't be exported" passed with `rejects.toThrow()` for that reason,
  not because the key was protected. Call with `.bind(subtle)`, expect the specific error
  (`InvalidAccessError`) and keep a positive control with an extractable key.
- **Closing a socket mid-request leaves two log lines, in an order that differs by
  operating system**: a test that counted "one line" passed twice on Windows and failed in
  CI on Linux. Wait for an event that happens with the good and the bad code alike (a hook
  that runs before the handler), never for a time; and run what can differ between
  systems in a Linux container (`node:<version>-slim` on a `git archive` copy) before the
  push.

## Server-side React

- **`renderToStaticMarkup` writes attributes as in the JSX and in prop order**
  (`autoComplete`, `inputMode`; `checked=""` before `value`). A test that searches the
  HTML for `autocomplete=` or a fixed attribute order finds nothing. Parse the markup, or
  search for the JSX spelling.
- **A `<title>` rendered by React 19 inside the page doesn't beat the one in
  `index.html`**: the browser reads the first `<title>` of the document. Set each screen's
  title with `document.title` from an effect.
- **What `main.tsx` creates lives as long as the tab, not as long as an action.** A store
  that remembered "I created the database" between operations undid another operation's
  write; logging out doesn't reload the page, and two tabs share IndexedDB. Keep no
  per-operation state in a module-level object: decide what to undo by reading the
  database, inside its transaction, under a cross-tab lock. Test two operations on the
  same object, and two objects on the same factory.
