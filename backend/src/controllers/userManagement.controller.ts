import { Request, Response } from 'express';
import pool, { transaction } from '../config/database';
import EncryptionUtil from '../utils/encryption';
import logger from '../utils/logger';
import { RoleAssignmentCreateInput } from '../models/approval.model';

export class UserManagementController {
    // Get all users
    static async getAllUsers(req: Request, res: Response): Promise<void> {
        try {
            const { role, active } = req.query;

            let query = `
                SELECT UserID, Username, Email, FullName, Department, Role,
                       IsActive, SAPUserCode, CreatedDate
                FROM Users
                WHERE 1=1
            `;
            const params: any[] = [];

            if (role) {
                params.push(role);
                query += ` AND Role = $${params.length}`;
            }

            if (active !== undefined) {
                params.push(active === 'true');
                query += ` AND IsActive = $${params.length}`;
            }

            query += ' ORDER BY FullName';

            const result = await pool.query(query, params);

            res.json({
                success: true,
                data: result.rows
            });
        } catch (error: any) {
            logger.error('Error getting users:', error);
            res.status(500).json({
                success: false,
                message: 'Error getting users'
            });
        }
    }

    // Get user by ID
    static async getUserById(req: Request, res: Response): Promise<void> {
        try {
            const userId = req.params.id;

            const result = await pool.query(
                `SELECT UserID, Username, Email, FullName, Department, Role,
                        IsActive, SAPUserCode, CreatedDate
                 FROM Users
                 WHERE UserID = $1`,
                [userId]
            );

            if (result.rows.length === 0) {
                res.status(404).json({
                    success: false,
                    message: 'User not found'
                });
                return;
            }

            // Get user's role assignments
            const assignmentsResult = await pool.query(
                `SELECT ra.*,
                        CASE
                            WHEN ra.ReferenceType = 'Project' THEN 'Project: ' || ra.ReferenceCode
                            WHEN ra.ReferenceType = 'CostCenter' THEN 'Cost Center: ' || ra.ReferenceCode
                            ELSE 'Global'
                        END as AssignmentName
                 FROM RoleAssignments ra
                 WHERE ra.UserID = $1 AND ra.IsActive = TRUE
                 ORDER BY ra.RoleType, ra.ReferenceCode`,
                [userId]
            );

            const user = {
                ...result.rows[0],
                roleAssignments: assignmentsResult.rows
            };

            res.json({
                success: true,
                data: user
            });
        } catch (error: any) {
            logger.error('Error getting user:', error);
            res.status(500).json({
                success: false,
                message: 'Error getting user'
            });
        }
    }

    // Update user
    static async updateUser(req: Request, res: Response): Promise<void> {
        try {
            const userId = req.params.id;
            const { email, fullname, department, role, isactive, sapusercode } = req.body;

            const updateFields: string[] = [];
            const values: any[] = [];
            let paramIndex = 1;

            if (email !== undefined) {
                updateFields.push(`Email = $${paramIndex++}`);
                values.push(email);
            }

            if (fullname !== undefined) {
                updateFields.push(`FullName = $${paramIndex++}`);
                values.push(fullname);
            }

            if (department !== undefined) {
                updateFields.push(`Department = $${paramIndex++}`);
                values.push(department);
            }

            if (role !== undefined) {
                updateFields.push(`Role = $${paramIndex++}`);
                values.push(role);
            }

            if (isactive !== undefined) {
                updateFields.push(`IsActive = $${paramIndex++}`);
                values.push(isactive);
            }

            if (sapusercode !== undefined) {
                updateFields.push(`SAPUserCode = $${paramIndex++}`);
                values.push(sapusercode);
            }

            if (updateFields.length === 0) {
                res.status(400).json({
                    success: false,
                    message: 'No fields to update'
                });
                return;
            }

            values.push(userId);

            const query = `
                UPDATE Users
                SET ${updateFields.join(', ')}
                WHERE UserID = $${paramIndex}
                RETURNING UserID, Username, Email, FullName, Department, Role, IsActive, SAPUserCode
            `;

            const result = await pool.query(query, values);

            logger.info('User updated', { userId, updatedBy: (req as any).user.userid });

            res.json({
                success: true,
                message: 'User updated successfully',
                data: result.rows[0]
            });
        } catch (error: any) {
            logger.error('Error updating user:', error);
            res.status(500).json({
                success: false,
                message: 'Error updating user'
            });
        }
    }

    // Create role assignment
    static async createRoleAssignment(req: Request, res: Response): Promise<void> {
        try {
            const assignmentData: RoleAssignmentCreateInput = req.body;

            // Validate user exists
            const userCheck = await pool.query(
                'SELECT UserID FROM Users WHERE UserID = $1',
                [assignmentData.userid]
            );

            if (userCheck.rows.length === 0) {
                res.status(404).json({
                    success: false,
                    message: 'User not found'
                });
                return;
            }

            const result = await pool.query(
                `INSERT INTO RoleAssignments (
                    UserID, RoleType, ReferenceType, ReferenceCode,
                    EffectiveDate, ExpiryDate
                ) VALUES ($1, $2, $3, $4, $5, $6)
                RETURNING *`,
                [
                    assignmentData.userid,
                    assignmentData.roletype,
                    assignmentData.referencetype,
                    assignmentData.referencecode,
                    assignmentData.effectivedate || new Date(),
                    assignmentData.expirydate || null
                ]
            );

            logger.info('Role assignment created', {
                assignmentId: result.rows[0].assignmentid,
                userId: assignmentData.userid,
                createdBy: (req as any).user.userid
            });

            res.status(201).json({
                success: true,
                message: 'Role assignment created successfully',
                data: result.rows[0]
            });
        } catch (error: any) {
            logger.error('Error creating role assignment:', error);
            res.status(500).json({
                success: false,
                message: 'Error creating role assignment'
            });
        }
    }

    // Get role assignments
    static async getRoleAssignments(req: Request, res: Response): Promise<void> {
        try {
            const { userid, roletype, referencetype, referencecode } = req.query;

            let query = `
                SELECT ra.*, u.FullName, u.Email, u.Department
                FROM RoleAssignments ra
                JOIN Users u ON ra.UserID = u.UserID
                WHERE ra.IsActive = TRUE
            `;
            const params: any[] = [];

            if (userid) {
                params.push(userid);
                query += ` AND ra.UserID = $${params.length}`;
            }

            if (roletype) {
                params.push(roletype);
                query += ` AND ra.RoleType = $${params.length}`;
            }

            if (referencetype) {
                params.push(referencetype);
                query += ` AND ra.ReferenceType = $${params.length}`;
            }

            if (referencecode) {
                params.push(referencecode);
                query += ` AND ra.ReferenceCode = $${params.length}`;
            }

            query += ' ORDER BY ra.RoleType, ra.ReferenceCode, u.FullName';

            const result = await pool.query(query, params);

            res.json({
                success: true,
                data: result.rows
            });
        } catch (error: any) {
            logger.error('Error getting role assignments:', error);
            res.status(500).json({
                success: false,
                message: 'Error getting role assignments'
            });
        }
    }

    // Deactivate role assignment
    static async deactivateRoleAssignment(req: Request, res: Response): Promise<void> {
        try {
            const assignmentId = req.params.id;

            await pool.query(
                'UPDATE RoleAssignments SET IsActive = FALSE WHERE AssignmentID = $1',
                [assignmentId]
            );

            logger.info('Role assignment deactivated', {
                assignmentId,
                deactivatedBy: (req as any).user.userid
            });

            res.json({
                success: true,
                message: 'Role assignment deactivated successfully'
            });
        } catch (error: any) {
            logger.error('Error deactivating role assignment:', error);
            res.status(500).json({
                success: false,
                message: 'Error deactivating role assignment'
            });
        }
    }

    // Get approvers by allocation
    static async getApproversByAllocation(req: Request, res: Response): Promise<void> {
        try {
            const { allocationType, allocationCode } = req.params;

            // Get Project Managers or Cost Center Managers
            const managerRoleType = allocationType === 'Project'
                ? 'ProjectManager'
                : 'CostCenterManager';

            const result = await pool.query(
                `SELECT u.UserID, u.FullName, u.Email, u.Department,
                        ra.RoleType, ra.ReferenceCode
                 FROM Users u
                 JOIN RoleAssignments ra ON u.UserID = ra.UserID
                 WHERE ra.ReferenceType = $1
                   AND ra.ReferenceCode = $2
                   AND ra.RoleType = $3
                   AND ra.IsActive = TRUE
                   AND u.IsActive = TRUE
                   AND (ra.ExpiryDate IS NULL OR ra.ExpiryDate > CURRENT_DATE)`,
                [allocationType, allocationCode, managerRoleType]
            );

            res.json({
                success: true,
                data: result.rows
            });
        } catch (error: any) {
            logger.error('Error getting approvers:', error);
            res.status(500).json({
                success: false,
                message: 'Error getting approvers'
            });
        }
    }

    // Get all approvers by role
    static async getApproversByRole(req: Request, res: Response): Promise<void> {
        try {
            const { role } = req.params;

            // For fixed roles (Operations Manager, Finance Manager, General Manager)
            const result = await pool.query(
                `SELECT UserID, Username, FullName, Email, Department, Role
                 FROM Users
                 WHERE Role = $1 AND IsActive = TRUE
                 ORDER BY FullName`,
                [role]
            );

            res.json({
                success: true,
                data: result.rows
            });
        } catch (error: any) {
            logger.error('Error getting approvers by role:', error);
            res.status(500).json({
                success: false,
                message: 'Error getting approvers by role'
            });
        }
    }

    // Get approval matrix - shows who approves what
    static async getApprovalMatrix(req: Request, res: Response): Promise<void> {
        try {
            const query = `
                SELECT
                    aw.WorkflowID,
                    aw.RequisitionType,
                    aw.AllocationType,
                    aw.StepNumber,
                    aw.ApproverRole,
                    aw.ApproverType,
                    aw.IsMandatory,
                    CASE
                        WHEN aw.ApproverType = 'Fixed' THEN
                            (SELECT COUNT(*) FROM Users WHERE Role = aw.ApproverRole AND IsActive = TRUE)
                        ELSE 0
                    END as AvailableApprovers
                FROM ApprovalWorkflows aw
                ORDER BY aw.RequisitionType, aw.AllocationType, aw.StepNumber
            `;

            const result = await pool.query(query);

            // Group by requisition type and allocation type
            const matrix = result.rows.reduce((acc: any, row: any) => {
                const key = `${row.requisitiontype}-${row.allocationtype}`;
                if (!acc[key]) {
                    acc[key] = {
                        requisitionType: row.requisitiontype,
                        allocationType: row.allocationtype,
                        steps: []
                    };
                }
                acc[key].steps.push({
                    stepNumber: row.stepnumber,
                    approverRole: row.approverrole,
                    approverType: row.approvertype,
                    isMandatory: row.ismandatory,
                    availableApprovers: row.availableapprovers
                });
                return acc;
            }, {});

            res.json({
                success: true,
                data: Object.values(matrix)
            });
        } catch (error: any) {
            logger.error('Error getting approval matrix:', error);
            res.status(500).json({
                success: false,
                message: 'Error getting approval matrix'
            });
        }
    }

    // Reset user password (Admin only)
    static async resetUserPassword(req: Request, res: Response): Promise<void> {
        try {
            const userId = req.params.id;
            const { newPassword } = req.body;

            const passwordHash = await EncryptionUtil.hashPassword(newPassword);

            await pool.query(
                'UPDATE Users SET PasswordHash = $1 WHERE UserID = $2',
                [passwordHash, userId]
            );

            logger.info('Password reset', {
                userId,
                resetBy: (req as any).user.userid
            });

            res.json({
                success: true,
                message: 'Password reset successfully'
            });
        } catch (error: any) {
            logger.error('Error resetting password:', error);
            res.status(500).json({
                success: false,
                message: 'Error resetting password'
            });
        }
    }
}

export default UserManagementController;
