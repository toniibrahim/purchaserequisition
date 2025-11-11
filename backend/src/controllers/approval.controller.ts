import { Request, Response } from 'express';
import workflowService from '../services/workflow.service';
import pool from '../config/database';
import logger from '../utils/logger';

export class ApprovalController {
    // Approve/Reject PR
    static async processPR(req: Request, res: Response): Promise<void> {
        try {
            const prId = parseInt(req.params.id);
            const userId = (req as any).user.userid;
            const { action, comments } = req.body;
            const ipAddress = req.ip;

            await workflowService.processApproval(
                prId,
                userId,
                action,
                comments || '',
                ipAddress
            );

            logger.info('PR approval processed', { prId, userId, action });

            res.json({
                success: true,
                message: `Purchase requisition ${action.toLowerCase()} successfully`
            });
        } catch (error: any) {
            logger.error('Error processing approval:', error);
            res.status(500).json({
                success: false,
                message: error.message || 'Error processing approval'
            });
        }
    }

    // Get workflow status
    static async getWorkflowStatus(req: Request, res: Response): Promise<void> {
        try {
            const prId = parseInt(req.params.id);

            const status = await workflowService.getWorkflowStatus(prId);

            res.json({
                success: true,
                data: status
            });
        } catch (error: any) {
            logger.error('Error getting workflow status:', error);
            res.status(500).json({
                success: false,
                message: 'Error getting workflow status'
            });
        }
    }

    // Get approval history
    static async getHistory(req: Request, res: Response): Promise<void> {
        try {
            const prId = req.params.id;

            const result = await pool.query(
                `SELECT ah.*, u.FullName as ApproverName, u.Email as ApproverEmail
                 FROM PRApprovalHistory ah
                 JOIN Users u ON ah.ApproverUserID = u.UserID
                 WHERE ah.PRID = $1
                 ORDER BY ah.ActionDate DESC`,
                [prId]
            );

            res.json({
                success: true,
                data: result.rows
            });
        } catch (error: any) {
            logger.error('Error getting approval history:', error);
            res.status(500).json({
                success: false,
                message: 'Error getting approval history'
            });
        }
    }
}

export default ApprovalController;
