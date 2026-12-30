import { defineConfig } from 'vite';
import { unlinkSync } from 'node:fs';
import { join } from 'node:path';
import react from '@vitejs/plugin-react';

const gameEntries = {
  'pinball/view.js': 'arcade/pinball.js',
  'parking/view.js': 'parking/view.js',
  'claw/view.js': 'arcade/claw.js',
  'claw/physics.js': 'arcade/claw-physics.js',
  'basketball/view.js': 'arcade/court.js',
  'sailing/view.js': 'arcade/regatta.js',
  'table.js': 'arcade/table.js',
  'invite.js': 'arcade/invite.js',
  'chess/engine.js': 'arcade/chess.js',
  'splendor/play.js': 'games/splendor/play.js'
};

export default defineConfig({
  build: {
    rollupOptions: {
      input: { main: 'index.html', workoutAgent: 'src/workout-agent.js', appMenu: 'src/app-menu.js' },
      output: {
        entryFileNames: chunk => chunk.name === 'appMenu' ? 'src/app-menu.js' : chunk.name === 'workoutAgent'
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

    // Each game loads its own scene on demand. Local games never import the relay.
    name: 'arcade-modules',
    apply: 'build',
    buildStart() {
      for (const [name, source] of Object.entries(gameEntries)) {
        this.emitFile({ type: 'chunk', id: 'src/' + source,
          fileName: 'games/' + name, preserveSignature: 'strict' });
      }
    },
  }, {
    name: 'arcade-dev-route',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = req.url.split('?')[0];
        const name = path.slice('/games/'.length);
        if (path.startsWith('/games/') && Object.hasOwn(gameEntries, name)) {
          req.url = '/src/' + gameEntries[name] + req.url.slice(path.length);
        } else if (/^\/games\/(parking|pinball|claw|basketball|sailing|chess|checkers|splendor)\/?$/.test(path)) {
          req.url = path.replace(/\/$/, '') + '/index.html' + req.url.slice(path.length);
        }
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
