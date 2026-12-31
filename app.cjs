// cPanel "Setup Node.js App" startup file. Run `npm run build` before uploading.
process.chdir(__dirname);
process.env.NODE_ENV = 'production';
import('./build/server.js').catch((err) => {
  console.error(err);
  process.exit(1);
});
