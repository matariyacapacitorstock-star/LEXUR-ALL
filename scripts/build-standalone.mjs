import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { build } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const OUT_DIR = path.resolve(ROOT_DIR, '.standalone-build');
const PUBLIC_DIR = path.resolve(ROOT_DIR, 'public');
const TARGET_HTML = path.resolve(PUBLIC_DIR, 'standalone-app.html');

function escapeInlineScript(code) {
  // Prevent any literal "</script" inside JS strings/comments from terminating the HTML <script> tag.
  return code.replace(/<\/(script)/gi, '<\\/$1');
}

function escapeInlineStyle(css) {
  // Prevent any literal "</style" inside CSS strings from terminating the HTML <style> tag.
  return css.replace(/<\/(style)/gi, '<\\/$1');
}

async function run() {
  if (fs.existsSync(OUT_DIR)) {
    fs.rmSync(OUT_DIR, { recursive: true, force: true });
  }

  try {
    await build({
      root: ROOT_DIR,
      configFile: false,
      logLevel: 'warn',
      plugins: [react(), tailwindcss()],
      resolve: {
        dedupe: ['react', 'react-dom'],
        alias: {
          '@': ROOT_DIR,
        },
      },
      define: {
        'process.env.NODE_ENV': JSON.stringify('production'),
      },
      build: {
        outDir: OUT_DIR,
        emptyOutDir: true,
        cssCodeSplit: false,
        assetsInlineLimit: 100_000_000,
        minify: true,
        sourcemap: false,
        reportCompressedSize: false,
        rollupOptions: {
          input: path.resolve(ROOT_DIR, 'src/main.tsx'),
          output: {
            format: 'iife',
            name: 'LexurStandaloneApp',
            inlineDynamicImports: true,
            entryFileNames: 'bundle.js',
            chunkFileNames: 'bundle.js',
            assetFileNames: (assetInfo) => {
              const name = assetInfo.names?.[0] ?? assetInfo.name ?? '';
              if (name.endsWith('.css')) return 'bundle.css';
              return 'assets/[name][extname]';
            },
          },
        },
      },
    });

    const jsPath = path.resolve(OUT_DIR, 'bundle.js');
    if (!fs.existsSync(jsPath)) {
      throw new Error('Standalone build did not emit bundle.js');
    }

    const cssFiles = fs
      .readdirSync(OUT_DIR)
      .filter((f) => f.toLowerCase().endsWith('.css'));

    const rawJs = fs.readFileSync(jsPath, 'utf8');
    const rawCss = cssFiles
      .map((f) => fs.readFileSync(path.resolve(OUT_DIR, f), 'utf8'))
      .join('\n');

    const safeJs = escapeInlineScript(rawJs);
    const safeCss = escapeInlineStyle(rawCss);

    const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>LEXUR | Capacitor Specification Management System</title>
    <meta name="description" content="Standalone offline capacitor specification management system for LEXUR and OEM product lines." />
    <meta name="lexur-standalone" content="true" />
    <style id="lexur-inline-css">${safeCss}</style>
  </head>
  <body class="bg-[#F8F7F4] text-[#1E242B] antialiased">
    <div id="root"></div>
    <script id="lexur-embedded-data" type="application/json">null</script>
    <script id="lexur-inline-js">${safeJs}</script>
  </body>
</html>
`;

    // Sanity check: only the intended closing </script> tags exist in the output HTML.
    const scriptCloseCount = (html.match(/<\/script>/gi) || []).length;
    if (scriptCloseCount !== 2) {
      throw new Error(
        `Expected exactly 2 </script> tags in standalone HTML, found ${scriptCloseCount}.`
      );
    }

    fs.mkdirSync(PUBLIC_DIR, { recursive: true });
    fs.writeFileSync(TARGET_HTML, html, 'utf8');

    const sizeKB = Math.round(Buffer.byteLength(html, 'utf8') / 1024);
    console.log(`Built standalone offline HTML: public/standalone-app.html (${sizeKB} KB)`);
  } finally {
    if (fs.existsSync(OUT_DIR)) {
      fs.rmSync(OUT_DIR, { recursive: true, force: true });
    }
  }
}

run().catch((err) => {
  console.error('Failed to build standalone HTML:', err);
  process.exit(1);
});
