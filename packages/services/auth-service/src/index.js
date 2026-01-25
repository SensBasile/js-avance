import Fastify from 'fastify';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { logger } from '@wtd/common-utils';
import { db } from "@wtd/common-mysql"
import { entities } from "@wtd/common-types"
const fastify = Fastify({ logger: false });
const PORT = 3002;
const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret';

const startServer = async () => {
  try {
    await db.initialize();
    logger('DB', 'Database connected successfully');
  } catch (err) {
    logger('DB', `Connection failed: ${err.message}`);
    process.exit(1);
  }

  fastify.post('/register', async (req, reply) => {
    const { alias, password } = req.body;

    if (!alias || !password) {
      return reply.code(400).send({ error: 'Missing alias or password' });
    }

    const userRepo = db.getRepository(User);

    const existing = await userRepo.findOneBy({ alias });
    if (existing) {
      return reply.code(409).send({ error: 'User already exists' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const newUser = userRepo.create({
      alias,
      password: hashedPassword,
      chips: 1000, // Default chips
      role: 'user'
    });

    await userRepo.save(newUser);

    logger('AUTH', `User registered: ${alias}`);
    return reply.code(201).send({ message: 'User created' });
  });

  fastify.post('/login', async (req, reply) => {
    const { alias, password } = req.body;
    const userRepo = db.getRepository(entities.User);

    const user = await userRepo.findOneBy({ alias });

    if (!user || !(await bcrypt.compare(password, user.password))) {
      return reply.code(401).send({ error: 'Invalid credentials' });
    }

    const token = jwt.sign(
      { id: user.id, role: user.role, alias: user.alias },
      JWT_SECRET,
      { expiresIn: '1y' }
    );

    logger('AUTH', `User logged in: ${alias}`);
    return { token };
  });

  fastify.get('/', async () => ({ service: 'Auth Service', status: 'online' }));

  try {
    await fastify.listen({ port: PORT, host: '0.0.0.0' });
    logger('AUTH', `Service running on port ${PORT}`);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

void startServer();
