import { Router } from 'express';
import ApprovalController from '../controllers/approval.controller';
import AuthMiddleware from '../middleware/auth.middleware';
import Validator from '../utils/validator';
import ValidationMiddleware from '../middleware/validation.middleware';

const router = Router();

// All routes require authentication
router.use(AuthMiddleware.authenticate);

// Process approval (approve/reject)
router.post(
    '/:id/process',
    Validator.approvePR(),
    ValidationMiddleware.validate,
    ApprovalController.processPR
);

// Get workflow status
router.get(
    '/:id/workflow',
    Validator.idParam(),
    ValidationMiddleware.validate,
    ApprovalController.getWorkflowStatus
);

// Get approval history
router.get(
    '/:id/history',
    Validator.idParam(),
    ValidationMiddleware.validate,
    ApprovalController.getHistory
);

export default router;
