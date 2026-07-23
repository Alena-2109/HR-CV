// PM2 process config. Runs the Express server, which in production also serves the built
// React SPA (client/dist) — a single process for both API and UI.
//
// Usage:
//   npm run build                 # build the client into client/dist
//   pm2 start ecosystem.config.cjs
//   pm2 logs cv-management
//   pm2 restart cv-management
//   pm2 stop cv-management
module.exports = {
  apps: [
    {
      name: "cv-management",
      cwd: "./server",
      // bootstrap.js runs `prisma generate` if needed, then loads index.js.
      script: "src/bootstrap.js",
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      max_memory_restart: "500M",
      env: {
        NODE_ENV: "production",
        PORT: 4000,
      },
    },
  ],
};
