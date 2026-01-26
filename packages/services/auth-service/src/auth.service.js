import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { db } from "@wtd/common-mysql";
import { User } from "@wtd/common-types";
import { logger, HttpError } from '@wtd/common-utils';

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret';

export const authService = {
  async register(alias, password, admin) {
    const userRepo = db.getRepository(User);

    const existing = await userRepo.findOneBy({ alias });
    if (existing) {
      throw new HttpError(409, 'User already exists');
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = userRepo.create({
      alias,
      password: hashedPassword,
      role: admin ? 'admin' : 'user',
    });

    newUser.tournamentParticipations = [];

    await userRepo.save(newUser);
    logger('AUTH', `User registered: ${alias}`);

    return { message: 'User created' };
  },

  async login(alias, password) {
    const userRepo = db.getRepository(User);

    const user = await userRepo.findOneBy({ alias });

    if (!user || !(await bcrypt.compare(password, user.password))) {
      throw new HttpError(401, 'Invalid credentials');
    }

    const token = jwt.sign(
      { id: user.id, role: user.role, alias: user.alias },
      JWT_SECRET,
      { expiresIn: '1y' }
    );

    logger('AUTH', `User logged in: ${alias}`);
    return { token };
  },

  async getHealth() {
    return { service: 'Auth Service', status: 'online' };
  }
};
