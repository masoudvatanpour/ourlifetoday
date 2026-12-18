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
