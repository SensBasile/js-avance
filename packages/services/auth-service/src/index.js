import express from 'express';
import { logger } from '@wtd/common-utils';

const app = express();
const PORT = 3002;

app.get('/', (req, res) => res.json({ service: 'Auth Service', status: 'online' }));

app.listen(PORT, () => {
    logger('AUTH', `Service démarré sur le port ${PORT}`);
});
