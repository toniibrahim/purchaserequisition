import { body, param, query, ValidationChain } from 'express-validator';

export class Validator {
    // User validation rules
    static userRegistration(): ValidationChain[] {
        return [
            body('username')
                .trim()
                .isLength({ min: 3, max: 100 })
                .withMessage('Username must be between 3 and 100 characters'),
            body('email')
                .isEmail()
                .normalizeEmail()
                .withMessage('Invalid email address'),
            body('fullname')
                .trim()
                .isLength({ min: 2, max: 255 })
                .withMessage('Full name must be between 2 and 255 characters'),
            body('password')
                .isLength({ min: 8 })
                .withMessage('Password must be at least 8 characters')
                .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
                .withMessage('Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character'),
            body('role')
                .isIn(['Initiator', 'ProjectManager', 'CostCenterManager', 'OperationsManager', 'FinanceManager', 'GeneralManager', 'ProcurementOfficer', 'Admin', 'Viewer'])
                .withMessage('Invalid role'),
        ];
    }

    static userLogin(): ValidationChain[] {
        return [
            body('username')
                .trim()
                .notEmpty()
                .withMessage('Username is required'),
            body('password')
                .notEmpty()
                .withMessage('Password is required'),
        ];
    }

    // PR validation rules
    static createPR(): ValidationChain[] {
        return [
            body('requireddate')
                .isISO8601()
                .withMessage('Invalid required date')
                .custom((value) => {
                    const reqDate = new Date(value);
                    const today = new Date();
                    today.setHours(0, 0, 0, 0);
                    if (reqDate < today) {
                        throw new Error('Required date must be today or in the future');
                    }
                    return true;
                }),
            body('requisitiontype')
                .isIn(['Inventory', 'Service', 'FixedAsset'])
                .withMessage('Invalid requisition type'),
            body('allocationtype')
                .isIn(['Project', 'CostCenter'])
                .withMessage('Invalid allocation type'),
            body('allocationcode')
                .trim()
                .notEmpty()
                .withMessage('Allocation code is required'),
            body('lines')
                .isArray({ min: 1 })
                .withMessage('At least one line item is required'),
            body('lines.*.itemdescription')
                .trim()
                .notEmpty()
                .withMessage('Item description is required'),
            body('lines.*.quantity')
                .isFloat({ min: 0.0001 })
                .withMessage('Quantity must be greater than 0'),
            body('lines.*.unitprice')
                .isFloat({ min: 0 })
                .withMessage('Unit price must be greater than or equal to 0'),
            body('lines.*.accountcode')
                .trim()
                .notEmpty()
                .withMessage('Account code is required'),
        ];
    }

    static updatePR(): ValidationChain[] {
        return [
            param('id')
                .isInt({ min: 1 })
                .withMessage('Invalid PR ID'),
            body('requireddate')
                .optional()
                .isISO8601()
                .withMessage('Invalid required date'),
            body('lines')
                .optional()
                .isArray({ min: 1 })
                .withMessage('At least one line item is required'),
        ];
    }

    static approvePR(): ValidationChain[] {
        return [
            param('id')
                .isInt({ min: 1 })
                .withMessage('Invalid PR ID'),
            body('action')
                .isIn(['Approved', 'Rejected', 'Returned'])
                .withMessage('Invalid action'),
            body('comments')
                .optional()
                .trim(),
        ];
    }

    // Budget validation rules
    static createBudget(): ValidationChain[] {
        return [
            body('fiscalyear')
                .isInt({ min: 2020, max: 2100 })
                .withMessage('Invalid fiscal year'),
            body('allocationtype')
                .isIn(['Project', 'CostCenter'])
                .withMessage('Invalid allocation type'),
            body('allocationcode')
                .trim()
                .notEmpty()
                .withMessage('Allocation code is required'),
            body('accountcode')
                .trim()
                .notEmpty()
                .withMessage('Account code is required'),
            body('budgetamount')
                .isFloat({ min: 0 })
                .withMessage('Budget amount must be greater than or equal to 0'),
            body('startdate')
                .isISO8601()
                .withMessage('Invalid start date'),
            body('enddate')
                .isISO8601()
                .withMessage('Invalid end date')
                .custom((endDate, { req }) => {
                    if (new Date(endDate) <= new Date(req.body.startdate)) {
                        throw new Error('End date must be after start date');
                    }
                    return true;
                }),
        ];
    }

    static checkBudget(): ValidationChain[] {
        return [
            body('allocationType')
                .isIn(['Project', 'CostCenter'])
                .withMessage('Invalid allocation type'),
            body('allocationCode')
                .trim()
                .notEmpty()
                .withMessage('Allocation code is required'),
            body('lines')
                .isArray({ min: 1 })
                .withMessage('At least one line item is required'),
            body('lines.*.accountCode')
                .trim()
                .notEmpty()
                .withMessage('Account code is required'),
            body('lines.*.amount')
                .isFloat({ min: 0 })
                .withMessage('Amount must be greater than or equal to 0'),
        ];
    }

    // Common validation rules
    static idParam(): ValidationChain[] {
        return [
            param('id')
                .isInt({ min: 1 })
                .withMessage('Invalid ID'),
        ];
    }

    static paginationQuery(): ValidationChain[] {
        return [
            query('page')
                .optional()
                .isInt({ min: 1 })
                .withMessage('Page must be a positive integer'),
            query('limit')
                .optional()
                .isInt({ min: 1, max: 100 })
                .withMessage('Limit must be between 1 and 100'),
        ];
    }
}

export default Validator;
