import jwt from 'jsonwebtoken';
import ms from 'ms';

const JWT_SECRET = process.env['JWT_SECRET'] || 'jwt-secret-key'
const JWT_EXPIRES_IN = process.env['JWT_EXPIRES_IN'] as number | ms.StringValue | undefined || '30min';
interface JWTPayload {
    userId: string;
    email: string;
}

export const generateJWTToken = (userId: string, email: string) => {
    return jwt.sign({ userId, email }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}

export const authenticateUser = (token: string) => {
    try {
        const payload = jwt.verify(token, JWT_SECRET) as JWTPayload;
        return payload.userId;
    } catch {
        return null;
    }
}