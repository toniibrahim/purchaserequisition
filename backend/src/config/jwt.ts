import dotenv from 'dotenv';

dotenv.config();

export interface JWTConfig {
    secret: string;
    expiresIn: string;
    refreshSecret: string;
    refreshExpiresIn: string;
}

export const jwtConfig: JWTConfig = {
    secret: process.env.JWT_SECRET || 'your-secret-key-change-this-in-production',
    expiresIn: process.env.JWT_EXPIRY || '24h',
    refreshSecret: process.env.JWT_REFRESH_SECRET || 'your-refresh-secret-key-change-this',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRY || '7d',
};

// Validate JWT configuration
export const validateJWTConfig = (): boolean => {
    if (!jwtConfig.secret || jwtConfig.secret === 'your-secret-key-change-this-in-production') {
        console.warn('⚠️ WARNING: Using default JWT secret. Change this in production!');
    }
    return true;
};

export default jwtConfig;
