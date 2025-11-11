import { Router } from 'express';
import AuthController from '../controllers/auth.controller';
import AuthMiddleware from '../middleware/auth.middleware';
import Validator from '../utils/validator';
import ValidationMiddleware from '../middleware/validation.middleware';

const router = Router();

// Public routes
router.post(
    '/register',
    Validator.userRegistration(),
    ValidationMiddleware.validate,
    AuthController.register
);

router.post(
    '/login',
    Validator.userLogin(),
    ValidationMiddleware.validate,
    AuthController.login
);

// Protected routes
router.get(
    '/profile',
    AuthMiddleware.authenticate,
    AuthController.getProfile
);

router.post(
    '/change-password',
    AuthMiddleware.authenticate,
    AuthController.changePassword
);

export default router;
