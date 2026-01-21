#!/bin/bash

echo "🚀 Configuration du démarrage simultané..."

# 1. Installation de 'concurrently' à la racine (option -W pour workspace root)
yarn add -D concurrently

# 2. Mise à jour du package.json racine pour ajouter le script "start" global
# On utilise jq si dispo, sinon on réécrit le fichier (plus simple ici de réécrire pour être sûr)
cat > package.json <<EOF
{
  "name": "wtd-poker-manager",
  "private": true,
  "type": "module",
  "packageManager": "yarn@4.11.0",
  "workspaces": [
    "packages/common/*",
    "packages/services/*"
  ],
  "scripts": {
    "start": "concurrently \"yarn:start:*\" --names \"GATEWAY,AUTH,TOURNAMENT\" --prefix-colors \"blue,magenta,yellow\"",
    "start:gateway": "yarn workspace @wtd/api-gateway start",
    "start:auth": "yarn workspace @wtd/auth-service start",
    "start:tournament": "yarn workspace @wtd/tournament-service start",
    "docker:up": "docker-compose up -d",
    "docker:down": "docker-compose down"
  },
  "devDependencies": {
    "concurrently": "^8.0.0"
  }
}
EOF

# 3. Initialisation de l'AUTH SERVICE (Port 3002)
echo "🔒 Configuration de Auth Service..."
mkdir -p packages/services/auth-service/src
cat > packages/services/auth-service/package.json <<EOF
{
  "name": "@wtd/auth-service",
  "version": "1.0.0",
  "type": "module",
  "main": "src/index.js",
  "scripts": {
    "start": "node src/index.js"
  },
  "dependencies": {
    "express": "^4.18.0",
    "@wtd/common-utils": "1.0.0"
  }
}
EOF

cat > packages/services/auth-service/src/index.js <<EOF
import express from 'express';
import { logger } from '@wtd/common-utils';

const app = express();
const PORT = 3002;

app.get('/', (req, res) => res.json({ service: 'Auth Service', status: 'online' }));

app.listen(PORT, () => {
    logger('AUTH', \`Service démarré sur le port \${PORT}\`);
});
EOF

# 4. Initialisation de l'API GATEWAY (Port 3000 - Point d'entrée)
echo "🌐 Configuration de API Gateway..."
mkdir -p packages/services/api-gateway/src
cat > packages/services/api-gateway/package.json <<EOF
{
  "name": "@wtd/api-gateway",
  "version": "1.0.0",
  "type": "module",
  "main": "src/index.js",
  "scripts": {
    "start": "node src/index.js"
  },
  "dependencies": {
    "express": "^4.18.0",
    "http-proxy-middleware": "^2.0.6",
    "@wtd/common-utils": "1.0.0"
  }
}
EOF

# Code du Gateway qui redirige les requêtes
cat > packages/services/api-gateway/src/index.js <<EOF
import express from 'express';
import { createProxyMiddleware } from 'http-proxy-middleware';
import { logger } from '@wtd/common-utils';

const app = express();
const PORT = 3000;

// Redirection vers Auth Service
app.use('/auth', createProxyMiddleware({
    target: 'http://localhost:3002',
    changeOrigin: true,
    pathRewrite: { '^/auth': '' }
}));

// Redirection vers Tournament Service
app.use('/api', createProxyMiddleware({
    target: 'http://localhost:3001',
    changeOrigin: true,
    pathRewrite: { '^/api': '' } // /api/tournaments -> /tournaments
}));

app.get('/', (req, res) => res.send('API Gateway Ready'));

app.listen(PORT, () => {
    logger('GATEWAY', \`Démarré sur http://localhost:\${PORT}\`);
});
EOF

echo "✅ Tout est prêt !"
