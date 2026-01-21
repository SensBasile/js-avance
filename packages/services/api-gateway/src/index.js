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
    logger('GATEWAY', `Démarré sur http://localhost:${PORT}`);
});
