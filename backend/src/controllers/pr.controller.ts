import { Request, Response } from 'express';
import pool, { transaction } from '../config/database';
import budgetService from '../services/budget.service';
import workflowService from '../services/workflow.service';
import logger from '../utils/logger';
import { PRCreateInput } from '../models/purchaseRequisition.model';

export class PRController {
    // Create new PR
    static async create(req: Request, res: Response): Promise<void> {
        try {
            const userId = (req as any).user.userid;
            const prData: PRCreateInput = req.body;

            // Check budget first
            const budgetCheck = await budgetService.checkBudget({
                allocationType: prData.allocationtype,
                allocationCode: prData.allocationcode,
                lines: prData.lines.map(line => ({
                    accountCode: line.accountcode,
                    amount: line.quantity * line.unitprice
                }))
            });

            const hasExceeded = budgetCheck.some(b => b.isExceeded);
            if (hasExceeded) {
                res.status(400).json({
                    success: false,
                    message: 'Budget exceeded',
                    budgetStatus: budgetCheck
                });
                return;
            }

            // Create PR in transaction
            const result = await transaction(async (client) => {
                // Generate PR number
                const year = new Date().getFullYear();
                const month = String(new Date().getMonth() + 1).padStart(2, '0');
                const countResult = await client.query(
                    `SELECT COUNT(*) as count FROM PurchaseRequisitions WHERE EXTRACT(YEAR FROM PRDate) = $1`,
                    [year]
                );
                const count = parseInt(countResult.rows[0].count) + 1;
                const prNumber = `PR-${year}-${month}-${String(count).padStart(4, '0')}`;

                // Calculate total
                const totalAmount = prData.lines.reduce((sum, line) =>
                    sum + (line.quantity * line.unitprice), 0
                );

                // Insert PR
                const prResult = await client.query(
                    `INSERT INTO PurchaseRequisitions (
                        PRNumber, PRDate, RequestedByUserID, RequiredDate,
                        RequisitionType, AllocationType, AllocationCode, TotalAmount, Remarks
                    ) VALUES ($1, CURRENT_DATE, $2, $3, $4, $5, $6, $7, $8)
                    RETURNING *`,
                    [
                        prNumber, userId, prData.requireddate,
                        prData.requisitiontype, prData.allocationtype,
                        prData.allocationcode, totalAmount, prData.remarks
                    ]
                );

                const pr = prResult.rows[0];

                // Insert lines
                for (let i = 0; i < prData.lines.length; i++) {
                    const line = prData.lines[i];
                    await client.query(
                        `INSERT INTO PurchaseRequisitionLines (
                            PRID, LineNum, ItemCode, ItemDescription, Quantity,
                            UoMCode, UnitPrice, LineTotal, AccountCode, LineRemarks
                        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
                        [
                            pr.prid, i + 1, line.itemcode, line.itemdescription,
                            line.quantity, line.uomcode, line.unitprice,
                            line.quantity * line.unitprice, line.accountcode,
                            line.lineremarks
                        ]
                    );
                }

                return pr;
            });

            // Initiate approval workflow
            await workflowService.initiatePRApproval(result.prid);

            logger.info('PR created successfully', { prid: result.prid, userId });

            res.status(201).json({
                success: true,
                message: 'Purchase requisition created successfully',
                data: result
            });
        } catch (error: any) {
            logger.error('Error creating PR:', error);
            res.status(500).json({
                success: false,
                message: error.message || 'Error creating purchase requisition'
            });
        }
    }

    // Get PR by ID
    static async getById(req: Request, res: Response): Promise<void> {
        try {
            const prId = req.params.id;

            const prResult = await pool.query(
                `SELECT pr.*, u.FullName as RequestedByName, u.Email as RequestedByEmail
                 FROM PurchaseRequisitions pr
                 JOIN Users u ON pr.RequestedByUserID = u.UserID
                 WHERE pr.PRID = $1`,
                [prId]
            );

            if (prResult.rows.length === 0) {
                res.status(404).json({
                    success: false,
                    message: 'Purchase requisition not found'
                });
                return;
            }

            const pr = prResult.rows[0];

            // Get lines
            const linesResult = await pool.query(
                'SELECT * FROM PurchaseRequisitionLines WHERE PRID = $1 ORDER BY LineNum',
                [prId]
            );

            // Get attachments
            const attachmentsResult = await pool.query(
                'SELECT * FROM PRAttachments WHERE PRID = $1',
                [prId]
            );

            res.json({
                success: true,
                data: {
                    ...pr,
                    lines: linesResult.rows,
                    attachments: attachmentsResult.rows
                }
            });
        } catch (error: any) {
            logger.error('Error getting PR:', error);
            res.status(500).json({
                success: false,
                message: 'Error getting purchase requisition'
            });
        }
    }

    // Get pending approvals for current user
    static async getPendingApprovals(req: Request, res: Response): Promise<void> {
        try {
            const userId = (req as any).user.userid;

            const result = await pool.query(
                `SELECT * FROM vw_pending_approvals
                 WHERE CurrentApproverUserID = $1
                 ORDER BY PRDate ASC`,
                [userId]
            );

            res.json({
                success: true,
                data: result.rows
            });
        } catch (error: any) {
            logger.error('Error getting pending approvals:', error);
            res.status(500).json({
                success: false,
                message: 'Error getting pending approvals'
            });
        }
    }

    // Get user's PRs
    static async getMyPRs(req: Request, res: Response): Promise<void> {
        try {
            const userId = (req as any).user.userid;

            const result = await pool.query(
                `SELECT pr.*, u.FullName as RequestedByName
                 FROM PurchaseRequisitions pr
                 JOIN Users u ON pr.RequestedByUserID = u.UserID
                 WHERE pr.RequestedByUserID = $1
                 ORDER BY pr.PRDate DESC`,
                [userId]
            );

            res.json({
                success: true,
                data: result.rows
            });
        } catch (error: any) {
            logger.error('Error getting user PRs:', error);
            res.status(500).json({
                success: false,
                message: 'Error getting purchase requisitions'
            });
        }
    }
}

export default PRController;
