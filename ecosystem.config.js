module.exports = {
    apps: [
      {
        name: 'api-dev',
        script: 'npm',
        args: 'run dev',
        watch: true,
        env: {
          NODE_ENV: 'development',
          DOTENV_CONFIG_PATH: '.env.dev'
        }
      },
      {
        name: 'api-prod',
        script: 'dist/server.js',
        interpreter: 'node',
        env: {
          NODE_ENV: 'production',
          DOTENV_CONFIG_PATH: '.env.prod'
        }
      }
    ]
  };
  