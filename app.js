// Passenger launches this CommonJS entry point directly.
const { createServer } = require('node:http'); // eslint-disable-line @typescript-eslint/no-require-imports
const next = require('next'); // eslint-disable-line @typescript-eslint/no-require-imports
process.env.NODE_ENV ||= 'production';
const app = next({ dev: false, dir: __dirname });
const handle = app.getRequestHandler();
app
  .prepare()
  .then(() => {
    const server = createServer((request, response) =>
      handle(request, response),
    );
    server.requestTimeout = 30_000;
    server.listen(
      Number(process.env.PORT || 3000),
      process.env.HOST || '127.0.0.1',
    );
  })
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
