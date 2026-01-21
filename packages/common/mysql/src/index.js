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
