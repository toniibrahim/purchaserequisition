import { Router } from 'express';
import BudgetController from '../controllers/budget.controller';
import AuthMiddleware from '../middleware/auth.middleware';
import Validator from '../utils/validator';
import ValidationMiddleware from '../middleware/validation.middleware';

const router = Router();

// All routes require authentication
router.use(AuthMiddleware.authenticate);

// Check budget
router.post(
    '/check',
    Validator.checkBudget(),
    ValidationMiddleware.validate,
    BudgetController.checkBudget
);

// Create budget (admin only)
router.post(
    '/',
    AuthMiddleware.authorize('Admin', 'FinanceManager'),
    Validator.createBudget(),
    ValidationMiddleware.validate,
    BudgetController.create
);

// Get budget utilization
router.get('/utilization', BudgetController.getUtilization);

// Get budgets by allocation
router.get('/:allocationType/:allocationCode', BudgetController.getByAllocation);

export default router;
