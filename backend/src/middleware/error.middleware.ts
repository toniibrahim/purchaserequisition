import { Request, Response, NextFunction } from 'express';
import logger from '../utils/logger';

export interface ApiError extends Error {
    statusCode?: number;
    errors?: any[];
}

export class ErrorMiddleware {
    // Global error handler
    static handle(
        err: ApiError,
        req: Request,
        res: Response,
        next: NextFunction
    ): void {
        // Log error
        logger.error('Error occurred:', {
            message: err.message,
            stack: err.stack,
            url: req.originalUrl,
            method: req.method,
            ip: req.ip,
            userId: (req as any).user?.userid
        });

        // Determine status code
        const statusCode = err.statusCode || 500;

        // Send error response
        res.status(statusCode).json({
            success: false,
            message: err.message || 'Internal Server Error',
            ...(process.env.NODE_ENV === 'development' && {
                stack: err.stack,
                errors: err.errors
            })
        });
    }

    // 404 Not Found handler
    static notFound(req: Request, res: Response, next: NextFunction): void {
        res.status(404).json({
            success: false,
            message: `Route ${req.originalUrl} not found`
        });
    }

    // Async error wrapper
    static asyncHandler(fn: Function) {
        return (req: Request, res: Response, next: NextFunction) => {
            Promise.resolve(fn(req, res, next)).catch(next);
        };
    }
}

// Custom error classes
export class ValidationError extends Error {
    statusCode = 400;
    constructor(message: string, public errors?: any[]) {
        super(message);
        this.name = 'ValidationError';
    }
}

export class UnauthorizedError extends Error {
    statusCode = 401;
    constructor(message: string = 'Unauthorized') {
        super(message);
        this.name = 'UnauthorizedError';
    }
}

export class ForbiddenError extends Error {
    statusCode = 403;
    constructor(message: string = 'Forbidden') {
        super(message);
        this.name = 'ForbiddenError';
    }
}

export class NotFoundError extends Error {
    statusCode = 404;
    constructor(message: string = 'Not Found') {
        super(message);
        this.name = 'NotFoundError';
    }
}

export class ConflictError extends Error {
    statusCode = 409;
    constructor(message: string = 'Conflict') {
        super(message);
        this.name = 'ConflictError';
    }
}

export default ErrorMiddleware;
