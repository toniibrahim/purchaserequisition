import express, { Application } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';

// Import configurations
import pool from './config/database';
import sapb1Service from './services/sapb1.service';
import emailService from './services/email.service';
import logger from './utils/logger';

// Import routes
import authRoutes from './routes/auth.routes';
import prRoutes from './routes/pr.routes';
import approvalRoutes from './routes/approval.routes';
import budgetRoutes from './routes/budget.routes';
import userManagementRoutes from './routes/userManagement.routes';
import fileRoutes from './routes/file.routes';

// Import middleware
import ErrorMiddleware from './middleware/error.middleware';

// Load environment variables
dotenv.config();

const app: Application = express();
const PORT = process.env.PORT || 3000;

// Security middleware
app.use(helmet());
app.use(cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:3001',
    credentials: true
}));

// Rate limiting
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // Limit each IP to 100 requests per windowMs
    message: 'Too many requests from this IP, please try again later.'
});
app.use('/api/', limiter);

// Body parser middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());

// Compression middleware
app.use(compression());

// Request logging middleware
app.use((req, res, next) => {
    logger.info(`${req.method} ${req.path}`, {
        ip: req.ip,
        userAgent: req.get('user-agent')
    });
    next();
});

// Health check endpoint
app.get('/health', (req, res) => {
    res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        environment: process.env.NODE_ENV || 'development'
    });
});

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/pr', prRoutes);
app.use('/api/approval', approvalRoutes);
app.use('/api/budget', budgetRoutes);
app.use('/api/user-management', userManagementRoutes);
app.use('/api/files', fileRoutes);

// SAP B1 master data endpoints
app.get('/api/sap/items', async (req, res) => {
    try {
        const items = await sapb1Service.getItems();
        res.json({ success: true, data: items });
    } catch (error: any) {
        res.status(500).json({ success: false, message: error.message });
    }
});

app.get('/api/sap/service-items', async (req, res) => {
    try {
        const items = await sapb1Service.getServiceItems();
        res.json({ success: true, data: items });
    } catch (error: any) {
        res.status(500).json({ success: false, message: error.message });
    }
});

app.get('/api/sap/projects', async (req, res) => {
    try {
        const projects = await sapb1Service.getProjects();
        res.json({ success: true, data: projects });
    } catch (error: any) {
        res.status(500).json({ success: false, message: error.message });
    }
});

app.get('/api/sap/accounts', async (req, res) => {
    try {
        const accounts = await sapb1Service.getChartOfAccounts();
        res.json({ success: true, data: accounts });
    } catch (error: any) {
        res.status(500).json({ success: false, message: error.message });
    }
});

app.get('/api/sap/vendors', async (req, res) => {
    try {
        const vendors = await sapb1Service.getBusinessPartners('cSupplier');
        res.json({ success: true, data: vendors });
    } catch (error: any) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// 404 handler
app.use(ErrorMiddleware.notFound);

// Global error handler
app.use(ErrorMiddleware.handle);

// Initialize services and start server
async function startServer() {
    try {
        // Test database connection
        await pool.query('SELECT NOW()');
        logger.info('✓ Database connected successfully');

        // Test SAP B1 connection (optional - comment out if SAP is not available)
        try {
            await sapb1Service.login();
            logger.info('✓ SAP B1 connected successfully');
        } catch (error) {
            logger.warn('⚠ SAP B1 connection failed. Continuing without SAP integration.');
        }

        // Test email service (optional)
        try {
            await emailService.verifyTransporter();
        } catch (error) {
            logger.warn('⚠ Email service verification failed. Email notifications may not work.');
        }

        // Start server
        app.listen(PORT, () => {
            logger.info(`🚀 Server is running on port ${PORT}`);
            logger.info(`📝 Environment: ${process.env.NODE_ENV || 'development'}`);
            logger.info(`🔗 API URL: http://localhost:${PORT}/api`);
            logger.info(`💚 Health check: http://localhost:${PORT}/health`);
        });
    } catch (error) {
        logger.error('Failed to start server:', error);
        process.exit(1);
    }
}

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
    logger.error('Uncaught Exception:', error);
    process.exit(1);
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
    logger.error('Unhandled Rejection at:', promise, 'reason:', reason);
    process.exit(1);
});

// Graceful shutdown
process.on('SIGTERM', () => {
    logger.info('SIGTERM received. Shutting down gracefully...');
    pool.end(() => {
        logger.info('Database pool closed');
        process.exit(0);
    });
});

// Start the server
startServer();

export default app;
