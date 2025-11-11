import { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import pool from '../config/database';
import { jwtConfig } from '../config/jwt';
import EncryptionUtil from '../utils/encryption';
import { UserCreateInput, UserLoginInput } from '../models/user.model';
import logger from '../utils/logger';

export class AuthController {
    // Register new user
    static async register(req: Request, res: Response): Promise<void> {
        try {
            const userData: UserCreateInput = req.body;

            // Check if user already exists
            const existingUser = await pool.query(
                'SELECT * FROM Users WHERE Username = $1 OR Email = $2',
                [userData.username, userData.email]
            );

            if (existingUser.rows.length > 0) {
                res.status(409).json({
                    success: false,
                    message: 'Username or email already exists'
                });
                return;
            }

            // Hash password
            const passwordHash = await EncryptionUtil.hashPassword(userData.password);

            // Insert user
            const result = await pool.query(
                `INSERT INTO Users (Username, Email, FullName, Department, Role, PasswordHash, SAPUserCode)
                 VALUES ($1, $2, $3, $4, $5, $6, $7)
                 RETURNING UserID, Username, Email, FullName, Department, Role, IsActive, CreatedDate`,
                [
                    userData.username,
                    userData.email,
                    userData.fullname,
                    userData.department || null,
                    userData.role,
                    passwordHash,
                    userData.sapusercode || null
                ]
            );

            const user = result.rows[0];

            logger.info('User registered successfully', { userId: user.userid });

            res.status(201).json({
                success: true,
                message: 'User registered successfully',
                data: user
            });
        } catch (error: any) {
            logger.error('Error registering user:', error);
            res.status(500).json({
                success: false,
                message: 'Error registering user',
                error: error.message
            });
        }
    }

    // Login user
    static async login(req: Request, res: Response): Promise<void> {
        try {
            const { username, password }: UserLoginInput = req.body;

            // Get user from database
            const result = await pool.query(
                'SELECT * FROM Users WHERE Username = $1 AND IsActive = TRUE',
                [username]
            );

            if (result.rows.length === 0) {
                res.status(401).json({
                    success: false,
                    message: 'Invalid credentials'
                });
                return;
            }

            const user = result.rows[0];

            // Verify password
            const isPasswordValid = await EncryptionUtil.comparePassword(
                password,
                user.passwordhash
            );

            if (!isPasswordValid) {
                res.status(401).json({
                    success: false,
                    message: 'Invalid credentials'
                });
                return;
            }

            // Generate JWT token
            const token = jwt.sign(
                {
                    userId: user.userid,
                    username: user.username,
                    role: user.role
                },
                jwtConfig.secret,
                { expiresIn: jwtConfig.expiresIn }
            );

            // Remove password from response
            delete user.passwordhash;

            logger.info('User logged in successfully', { userId: user.userid });

            res.json({
                success: true,
                message: 'Login successful',
                data: {
                    user,
                    token
                }
            });
        } catch (error: any) {
            logger.error('Error logging in:', error);
            res.status(500).json({
                success: false,
                message: 'Error logging in',
                error: error.message
            });
        }
    }

    // Get current user profile
    static async getProfile(req: Request, res: Response): Promise<void> {
        try {
            const user = (req as any).user;

            delete user.passwordhash;

            res.json({
                success: true,
                data: user
            });
        } catch (error: any) {
            logger.error('Error getting profile:', error);
            res.status(500).json({
                success: false,
                message: 'Error getting profile',
                error: error.message
            });
        }
    }

    // Change password
    static async changePassword(req: Request, res: Response): Promise<void> {
        try {
            const userId = (req as any).user.userid;
            const { currentPassword, newPassword } = req.body;

            // Get user
            const result = await pool.query(
                'SELECT * FROM Users WHERE UserID = $1',
                [userId]
            );

            const user = result.rows[0];

            // Verify current password
            const isPasswordValid = await EncryptionUtil.comparePassword(
                currentPassword,
                user.passwordhash
            );

            if (!isPasswordValid) {
                res.status(401).json({
                    success: false,
                    message: 'Current password is incorrect'
                });
                return;
            }

            // Hash new password
            const newPasswordHash = await EncryptionUtil.hashPassword(newPassword);

            // Update password
            await pool.query(
                'UPDATE Users SET PasswordHash = $1 WHERE UserID = $2',
                [newPasswordHash, userId]
            );

            logger.info('Password changed successfully', { userId });

            res.json({
                success: true,
                message: 'Password changed successfully'
            });
        } catch (error: any) {
            logger.error('Error changing password:', error);
            res.status(500).json({
                success: false,
                message: 'Error changing password',
                error: error.message
            });
        }
    }
}

export default AuthController;
