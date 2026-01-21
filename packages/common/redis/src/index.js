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
