import { defineConfig } from 'vite';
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
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        req.url = req.url.replace(/^\/workout\/?(?=\?|$)/, '/workout/index.html');
        next();
      });
    },
  }],
});
