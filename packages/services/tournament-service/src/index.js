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
        await redis.set(`tournament:${id}:status`, 'REGISTERING');

        logger('TOURNAMENT', `Nouveau tournoi créé: ${name} (ID: ${id})`);

        res.status(201).json({ id, name, status: 'REGISTERING' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Erreur création tournoi' });
    }
});

// Initialiser la DB (juste pour la démo)
const initDB = async () => {
    await db.query(`
        CREATE TABLE IF NOT EXISTS tournaments (
            id INT AUTO_INCREMENT PRIMARY KEY,
            name VARCHAR(255) NOT NULL,
            created_at DATETIME
        )
    `);
    logger('TOURNAMENT', 'Table tournaments vérifiée');
};

app.listen(PORT, async () => {
    await initDB();
    logger('TOURNAMENT', `Service démarré sur le port ${PORT}`);
});
