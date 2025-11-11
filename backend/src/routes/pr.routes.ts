import { Router } from 'express';
import PRController from '../controllers/pr.controller';
import AuthMiddleware from '../middleware/auth.middleware';
import Validator from '../utils/validator';
import ValidationMiddleware from '../middleware/validation.middleware';

const router = Router();

// All routes require authentication
router.use(AuthMiddleware.authenticate);

// Create PR
router.post(
    '/',
    Validator.createPR(),
    ValidationMiddleware.validate,
    PRController.create
);

// Get user's PRs
router.get('/my-prs', PRController.getMyPRs);

// Get pending approvals
router.get('/pending-approvals', PRController.getPendingApprovals);

// Get PR by ID
router.get(
    '/:id',
    Validator.idParam(),
    ValidationMiddleware.validate,
    AuthMiddleware.canAccessPR,
    PRController.getById
);

export default router;
