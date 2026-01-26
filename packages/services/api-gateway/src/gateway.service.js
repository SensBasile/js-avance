import jwt from 'jsonwebtoken';
import { HttpError } from '@wtd/common-utils';

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret';

export const gatewayService = {
  verifyToken(authHeader) {
    if (!authHeader) {
      throw new HttpError(401, 'No token provided');
    }

    const token = authHeader.split(' ')[1];

    try {
      return jwt.verify(token, JWT_SECRET);
    } catch (err) {
      throw new HttpError(401, `Unauthorized: ${err.message}`);
    }
  },
  getHealth() {
    return 'API Gateway Ready';
  }
};
