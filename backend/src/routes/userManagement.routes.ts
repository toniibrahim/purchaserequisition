import { Router } from 'express';
import UserManagementController from '../controllers/userManagement.controller';
import AuthMiddleware from '../middleware/auth.middleware';
import Validator from '../utils/validator';
import ValidationMiddleware from '../middleware/validation.middleware';

const router = Router();

// All routes require authentication
router.use(AuthMiddleware.authenticate);

// Get all users (Admin only)
router.get(
    '/users',
    AuthMiddleware.authorize('Admin', 'FinanceManager', 'GeneralManager'),
    UserManagementController.getAllUsers
);

// Get user by ID
router.get(
    '/users/:id',
    Validator.idParam(),
    ValidationMiddleware.validate,
    UserManagementController.getUserById
);

// Update user (Admin only)
router.put(
    '/users/:id',
    AuthMiddleware.authorize('Admin'),
    Validator.idParam(),
    ValidationMiddleware.validate,
    UserManagementController.updateUser
);

// Reset user password (Admin only)
router.post(
    '/users/:id/reset-password',
    AuthMiddleware.authorize('Admin'),
    Validator.idParam(),
    ValidationMiddleware.validate,
    UserManagementController.resetUserPassword
);

// Role Assignments
router.post(
    '/role-assignments',
    AuthMiddleware.authorize('Admin', 'GeneralManager'),
    UserManagementController.createRoleAssignment
);

router.get(
    '/role-assignments',
    UserManagementController.getRoleAssignments
);

router.delete(
    '/role-assignments/:id',
    AuthMiddleware.authorize('Admin', 'GeneralManager'),
    Validator.idParam(),
    ValidationMiddleware.validate,
    UserManagementController.deactivateRoleAssignment
);

// Get approvers
router.get(
    '/approvers/:allocationType/:allocationCode',
    UserManagementController.getApproversByAllocation
);

router.get(
    '/approvers/role/:role',
    UserManagementController.getApproversByRole
);

// Get approval matrix
router.get(
    '/approval-matrix',
    UserManagementController.getApprovalMatrix
);

export default router;
