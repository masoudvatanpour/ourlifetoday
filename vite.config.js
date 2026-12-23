import { defineConfig } from 'vite';
import { unlinkSync } from 'node:fs';
import { join } from 'node:path';
import react from '@vitejs/plugin-react';

export default defineConfig({
  build: {
    rollupOptions: {
      input: { main: 'index.html', workoutAgent: 'src/workout-agent.js' },
      output: {
        entryFileNames: chunk => chunk.name === 'workoutAgent'
          ? 'src/workout-agent.js' : 'assets/[name]-[hash].js',
      },
    },
  },
  plugins: [react(), {
    name: 'adventure-worlds',
    apply: 'build',
    buildStart() {
      this.emitFile({ type: 'chunk', id: 'src/adventures/view.js',
        fileName: 'games/world.js', preserveSignature: 'strict' });
    },
  }, {
    name: 'adventure-dev',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        req.url = req.url.replace(/^\/games\/world\.js(?=\?|$)/, '/src/adventures/view.js')
          .replace(/^\/games\/(dino|guinea)\/?(?=\?|$)/, '/games/$1/index.html');
        next();
      });
    },
  }, {
    // Bundle the renderer only for Parking. Keep the static controls and plan
    // view usable even on hosts that serve public/games without a build.
    name: 'parking-renderer',
    apply: 'build',
    buildStart() {
      this.emitFile({ type: 'chunk', id: 'src/parking/view.js',
        fileName: 'games/parking/view.js', preserveSignature: 'strict' });
    },
  }, {
    name: 'parking-dev-route',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        req.url = req.url.replace(/^\/games\/parking\/view\.js(?=\?|$)/, '/src/parking/view.js')
          .replace(/^\/games\/parking\/?(?=\?|$)/, '/games/parking/index.html');
        next();
      });
    },
  }, {
    name: 'workout-dev-route',
    writeBundle({dir}) {
      // Remove Vite's generated public copy. The function reads the source file.
      unlinkSync(join(dir,'workout/data.json'));
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url.split('?')[0] === '/workout/data.json') {
          res.statusCode = 404;
          return res.end();
        }
        req.url = req.url.replace(/^\/workout\/?(?=\?|$)/, '/workout/index.html');
        next();
      });
    },
  }],
});
