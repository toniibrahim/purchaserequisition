import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { jwtConfig } from '../config/jwt';
import pool from '../config/database';
import { User, UserRole } from '../models/user.model';

export interface AuthRequest extends Request {
    user?: User;
}

export class AuthMiddleware {
    // Verify JWT token and attach user to request
    static async authenticate(
        req: AuthRequest,
        res: Response,
        next: NextFunction
    ): Promise<void> {
        try {
            // Get token from header
            const authHeader = req.headers.authorization;

            if (!authHeader || !authHeader.startsWith('Bearer ')) {
                res.status(401).json({
                    success: false,
                    message: 'No token provided'
                });
                return;
            }

            const token = authHeader.substring(7);

            // Verify token
            const decoded: any = jwt.verify(token, jwtConfig.secret);

            // Get user from database
            const result = await pool.query(
                'SELECT * FROM Users WHERE UserID = $1 AND IsActive = TRUE',
                [decoded.userId]
            );

            if (result.rows.length === 0) {
                res.status(401).json({
                    success: false,
                    message: 'User not found or inactive'
                });
                return;
            }

            // Attach user to request
            req.user = result.rows[0];
            next();
        } catch (error: any) {
            if (error.name === 'TokenExpiredError') {
                res.status(401).json({
                    success: false,
                    message: 'Token expired'
                });
            } else if (error.name === 'JsonWebTokenError') {
                res.status(401).json({
                    success: false,
                    message: 'Invalid token'
                });
            } else {
                res.status(500).json({
                    success: false,
                    message: 'Authentication failed'
                });
            }
        }
    }

    // Check if user has required role(s)
    static authorize(...roles: UserRole[]) {
        return (req: AuthRequest, res: Response, next: NextFunction): void => {
            if (!req.user) {
                res.status(401).json({
                    success: false,
                    message: 'User not authenticated'
                });
                return;
            }

            if (!roles.includes(req.user.role as UserRole)) {
                res.status(403).json({
                    success: false,
                    message: 'Insufficient permissions'
                });
                return;
            }

            next();
        };
    }

    // Check if user is admin
    static isAdmin(req: AuthRequest, res: Response, next: NextFunction): void {
        if (!req.user) {
            res.status(401).json({
                success: false,
                message: 'User not authenticated'
            });
            return;
        }

        if (req.user.role !== 'Admin') {
            res.status(403).json({
                success: false,
                message: 'Admin access required'
            });
            return;
        }

        next();
    }

    // Check if user can access PR (is creator or approver)
    static async canAccessPR(
        req: AuthRequest,
        res: Response,
        next: NextFunction
    ): Promise<void> {
        try {
            const prId = req.params.id;
            const userId = req.user?.userid;

            if (!userId) {
                res.status(401).json({
                    success: false,
                    message: 'User not authenticated'
                });
                return;
            }

            // Admin can access all PRs
            if (req.user?.role === 'Admin') {
                next();
                return;
            }

            // Check if user is creator or current approver
            const result = await pool.query(
                `SELECT * FROM PurchaseRequisitions
                 WHERE PRID = $1
                 AND (RequestedByUserID = $2 OR CurrentApproverUserID = $2)`,
                [prId, userId]
            );

            if (result.rows.length === 0) {
                res.status(403).json({
                    success: false,
                    message: 'Access denied to this purchase requisition'
                });
                return;
            }

            next();
        } catch (error) {
            res.status(500).json({
                success: false,
                message: 'Error checking PR access'
            });
        }
    }
}

export default AuthMiddleware;
