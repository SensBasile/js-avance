import express from 'express';
import { db } from '@wtd/common-mysql';
import {valkey } from '@wtd/common-valkey';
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
        await redis.set(`tournament:${id}:status`, 'REGISTERING');

        logger('TOURNAMENT', `Nouveau tournoi créé: ${name} (ID: ${id})`);

        res.status(201).json({ id, name, status: 'REGISTERING' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Erreur création tournoi' });
    }
});

const initDB = async () => {
  await db.initialize()
    .then(() => {
      console.log("🔌 TypeORM DataSource has been initialized!");
    })
    .catch((err) => {
      console.error("Error during Data Source initialization:", err);
    });
    logger('TOURNAMENT', 'Table tournaments vérifiée');
};

app.listen(PORT, async () => {
    await initDB();
    logger('TOURNAMENT', `Service démarré sur le port ${PORT}`);
});
