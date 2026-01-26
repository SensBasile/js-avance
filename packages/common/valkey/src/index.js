import Valkey from 'iovalkey';

const url = process.env.VALKEY_URL || process.env.REDIS_URL || 'redis://localhost:6379';

const client = new Valkey(url);

client.on('error', (err) => {
  console.error('Valkey Client Error', err);
});

client.on('connect', () => {
  console.log('🔌 Valkey Client initialized');
});

const valkey = client;
export const subClient = valkey.duplicate();
export const pubClient = valkey.duplicate();
