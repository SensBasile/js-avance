#!/bin/bash

# --- 1. Nettoyage (si nécessaire) et Structure ---
echo "🧹 Préparation de l'environnement JS..."
rm -f tsconfig.json
rm -f packages/*/tsconfig.json
rm -rf packages/*/dist

# On s'assure que les dossiers existent [cite: 323]
mkdir -p packages/common/{types,utils,redis,mysql}
mkdir -p packages/services/{api-gateway,auth-service,tournament-service}

# --- 2. Configuration Racine (package.json) ---
# On retire TypeScript et on ajoute les vraies librairies
echo "📦 Configuration du package.json racine..."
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
    "start:tournament": "yarn workspace @wtd/tournament-service start",
    "start:auth": "yarn workspace @wtd/auth-service start",
    "docker:up": "docker-compose up -d"
  }
}
EOF

# --- 3. Docker Compose (Base de données) ---
# Identique au slide
echo "🐳 Génération du docker-compose.yml..."
cat > docker-compose.yml <<EOF
version: '3.8'
services:
  mysql:
    image: mysql:8.0
    environment:
      MYSQL_ROOT_PASSWORD: root
      MYSQL_DATABASE: wtd
    ports:
      - "3306:3306"
    volumes:
      - mysql-data:/var/lib/mysql
    healthcheck:
      test: ["CMD", "mysqladmin" ,"ping", "-h", "localhost"]
      timeout: 20s
      retries: 10

  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    volumes:
      - redis-data:/data

volumes:
  mysql-data:
  redis-data:
EOF

# --- 4. Création des modules COMMON (Code JS) ---

# --- A. Common MySQL ---
echo "🗄️ Création de @wtd/common-mysql..."
mkdir -p packages/common/mysql/src
cat > packages/common/mysql/package.json <<EOF
{
  "name": "@wtd/common-mysql",
  "version": "1.0.0",
  "type": "module",
  "main": "src/index.js",
  "dependencies": {
    "mysql2": "^3.9.0"
  }
}
EOF

# Code de connexion MySQL
cat > packages/common/mysql/src/index.js <<EOF
import mysql from 'mysql2/promise';

// Configuration basée sur le docker-compose
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || 'root',
  database: process.env.DB_NAME || 'wtd',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

export const db = pool;
console.log('🔌 MySQL Pool initialized');
EOF

# --- B. Common Redis ---
echo "⚡ Création de @wtd/common-redis..."
mkdir -p packages/common/redis/src
cat > packages/common/redis/package.json <<EOF
{
  "name": "@wtd/common-redis",
  "version": "1.0.0",
  "type": "module",
  "main": "src/index.js",
  "dependencies": {
    "redis": "^4.6.0"
  }
}
EOF

# Code de connexion Redis
cat > packages/common/redis/src/index.js <<EOF
import { createClient } from 'redis';

const client = createClient({
  url: process.env.REDIS_URL || 'redis://localhost:6379'
});

client.on('error', (err) => console.log('Redis Client Error', err));

// On connecte le client dès l'import pour simplifier l'exemple
// Dans une vraie app, on gérerait ça dans une fonction d'init
(async () => {
    if (!client.isOpen) await client.connect();
})();

export const redis = client;
console.log('🔌 Redis Client initialized');
EOF

# --- C. Common Utils ---
echo "🛠️ Création de @wtd/common-utils..."
mkdir -p packages/common/utils/src
cat > packages/common/utils/package.json <<EOF
{
  "name": "@wtd/common-utils",
  "version": "1.0.0",
  "type": "module",
  "main": "src/index.js"
}
EOF

cat > packages/common/utils/src/index.js <<EOF
export const logger = (service, msg) => {
    console.log(\`[\${new Date().toISOString()}] [\${service}] \${msg}\`);
};
EOF

# --- 5. Création des SERVICES (Application) ---

# --- Service Tournament ---
echo "🏆 Création de @wtd/tournament-service..."
mkdir -p packages/services/tournament-service/src

# package.json du service avec dépendances internes
cat > packages/services/tournament-service/package.json <<EOF
{
  "name": "@wtd/tournament-service",
  "version": "1.0.0",
  "type": "module",
  "main": "src/index.js",
  "scripts": {
    "start": "node src/index.js"
  },
  "dependencies": {
    "express": "^4.18.0",
    "@wtd/common-mysql": "1.0.0",
    "@wtd/common-redis": "1.0.0",
    "@wtd/common-utils": "1.0.0"
  }
}
EOF

# Code du serveur Tournament
cat > packages/services/tournament-service/src/index.js <<EOF
import express from 'express';
import { db } from '@wtd/common-mysql';
import { redis } from '@wtd/common-redis';
import { logger } from '@wtd/common-utils';

const app = express();
const PORT = 3001;

app.use(express.json());

// Endpoint de santé
app.get('/', (req, res) => {
    res.json({ service: 'Tournament Service', status: 'online' });
});

// Créer un tournoi (Exemple slide )
app.post('/tournaments', async (req, res) => {
    const { name, structure } = req.body;

    try {
        // 1. Sauvegarde en DB
        const [result] = await db.query(
            'INSERT INTO tournaments (name, created_at) VALUES (?, NOW())',
            [name]
        );
        const id = result.insertId;

        // 2. Mise en cache Redis (Ex: État du tournoi)
        await redis.set(\`tournament:\${id}:status\`, 'REGISTERING');

        logger('TOURNAMENT', \`Nouveau tournoi créé: \${name} (ID: \${id})\`);

        res.status(201).json({ id, name, status: 'REGISTERING' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Erreur création tournoi' });
    }
});

// Initialiser la DB (juste pour la démo)
const initDB = async () => {
    await db.query(\`
        CREATE TABLE IF NOT EXISTS tournaments (
            id INT AUTO_INCREMENT PRIMARY KEY,
            name VARCHAR(255) NOT NULL,
            created_at DATETIME
        )
    \`);
    logger('TOURNAMENT', 'Table tournaments vérifiée');
};

app.listen(PORT, async () => {
    await initDB();
    logger('TOURNAMENT', \`Service démarré sur le port \${PORT}\`);
});
EOF

echo "✅ Code Javascript généré !"
echo "👉 Étape suivante : lancez 'yarn install' puis 'docker-compose up -d'"
