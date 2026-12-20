const esbuild = require('esbuild');
const fs = require('node:fs');
const shell = fs.readFileSync('public/index.html', 'utf8');
for (const [name, title] of Object.entries({
  analyze: 'Analyze a deal',
  saved: 'Saved deals',
  help: 'Help',
  about: 'About',
})) {
  fs.writeFileSync('public/' + name + '.html', shell.replace('Explore properties', title));
}
esbuild.buildSync({
  external: ['/images/*'],
  entryPoints: ['src/app.jsx'],
  bundle: true,
  minify: true,
  outdir: 'public/build',
  loader: { '.woff2': 'file', '.png': 'file' },
  assetNames: '[name]-[hash]',
  target: ['chrome110', 'firefox115', 'safari16'],
  jsx: 'automatic',
});
