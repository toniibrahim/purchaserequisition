import pool from '../config/database';
import emailService from './email.service';
import { ApprovalWorkflow, ApprovalStep, WorkflowStatus } from '../models/approval.model';
import { PurchaseRequisition } from '../models/purchaseRequisition.model';

class WorkflowService {
    async getWorkflowSteps(
        requisitionType: string,
        allocationType: string
    ): Promise<ApprovalWorkflow[]> {
        const query = `
            SELECT * FROM ApprovalWorkflows
            WHERE RequisitionType = $1
              AND AllocationType = $2
            ORDER BY StepNumber ASC
        `;

        const result = await pool.query(query, [requisitionType, allocationType]);
        return result.rows;
    }

    async getNextApprover(
        prid: number,
        requisitionType: string,
        allocationType: string,
        allocationCode: string,
        currentStep: number
    ): Promise<{ userId: number; userName: string; userEmail: string; role: string } | null> {
        // Get the next workflow step
        const nextStep = currentStep + 1;

        const workflowQuery = `
            SELECT * FROM ApprovalWorkflows
            WHERE RequisitionType = $1
              AND AllocationType = $2
              AND StepNumber = $3
        `;

        const workflowResult = await pool.query(workflowQuery, [
            requisitionType,
            allocationType,
            nextStep
        ]);

        if (workflowResult.rows.length === 0) {
            // No more steps, approval is complete
            return null;
        }

        const workflow = workflowResult.rows[0];
        const approverRole = workflow.approverrole;

        // Find the approver based on role
        let approver;

        if (workflow.approvertype === 'Dynamic') {
            // Dynamic approver based on project/cost center
            if (approverRole === 'ProjectManager') {
                // Get project manager from SAP B1 or role assignments
                approver = await this.getDynamicApprover(
                    'ProjectManager',
                    'Project',
                    allocationCode
                );
            } else if (approverRole === 'CostCenterManager') {
                // Get cost center manager from role assignments
                approver = await this.getDynamicApprover(
                    'CostCenterManager',
                    'CostCenter',
                    allocationCode
                );
            }
        } else {
            // Fixed approver (Operations Manager, Finance Manager, General Manager)
            approver = await this.getFixedApprover(approverRole);
        }

        if (!approver) {
            throw new Error(`No approver found for role: ${approverRole}`);
        }

        return {
            userId: approver.userid,
            userName: approver.fullname,
            userEmail: approver.email,
            role: approverRole
        };
    }

    private async getDynamicApprover(
        roleType: string,
        referenceType: string,
        referenceCode: string
    ): Promise<any | null> {
        const query = `
            SELECT u.* FROM Users u
            JOIN RoleAssignments ra ON u.UserID = ra.UserID
            WHERE ra.RoleType = $1
              AND ra.ReferenceType = $2
              AND ra.ReferenceCode = $3
              AND ra.IsActive = TRUE
              AND u.IsActive = TRUE
              AND (ra.ExpiryDate IS NULL OR ra.ExpiryDate > CURRENT_DATE)
            LIMIT 1
        `;

        const result = await pool.query(query, [roleType, referenceType, referenceCode]);
        return result.rows[0] || null;
    }

    private async getFixedApprover(roleType: string): Promise<any | null> {
        const query = `
            SELECT u.* FROM Users u
            WHERE u.Role = $1
              AND u.IsActive = TRUE
            LIMIT 1
        `;

        const result = await pool.query(query, [roleType]);
        return result.rows[0] || null;
    }

    async initiatePRApproval(prid: number): Promise<void> {
        // Get PR details
        const prQuery = `
            SELECT * FROM PurchaseRequisitions
            WHERE PRID = $1
        `;

        const prResult = await pool.query(prQuery, [prid]);
        const pr = prResult.rows[0];

        if (!pr) {
            throw new Error('Purchase Requisition not found');
        }

        // Get first approver
        const approver = await this.getNextApprover(
            prid,
            pr.requisitiontype,
            pr.allocationtype,
            pr.allocationcode,
            0
        );

        if (!approver) {
            throw new Error('No approver found for the workflow');
        }

        // Update PR status
        const statusMap: { [key: string]: string } = {
            'ProjectManager': 'PendingPMApproval',
            'CostCenterManager': 'PendingCCMApproval',
            'OperationsManager': 'PendingOMApproval',
            'FinanceManager': 'PendingFMApproval',
            'GeneralManager': 'PendingGMApproval'
        };

        const newStatus = statusMap[approver.role] || 'Pending';

        await pool.query(
            `UPDATE PurchaseRequisitions
             SET Status = $1, CurrentStep = 1, CurrentApproverUserID = $2
             WHERE PRID = $3`,
            [newStatus, approver.userId, prid]
        );

        // Send email notification
        await this.sendApprovalEmail(prid, approver.userId);
    }

    async processApproval(
        prid: number,
        approverUserId: number,
        action: 'Approved' | 'Rejected' | 'Returned',
        comments: string,
        ipAddress?: string
    ): Promise<void> {
        // Get PR details
        const prQuery = `
            SELECT pr.*, u.FullName as RequestedByName, u.Email as RequestedByEmail
            FROM PurchaseRequisitions pr
            JOIN Users u ON pr.RequestedByUserID = u.UserID
            WHERE pr.PRID = $1
        `;

        const prResult = await pool.query(prQuery, [prid]);
        const pr = prResult.rows[0];

        if (!pr) {
            throw new Error('Purchase Requisition not found');
        }

        // Get approver details
        const approverQuery = `SELECT * FROM Users WHERE UserID = $1`;
        const approverResult = await pool.query(approverQuery, [approverUserId]);
        const approver = approverResult.rows[0];

        // Log approval action
        await pool.query(
            `INSERT INTO PRApprovalHistory (PRID, StepNumber, ApproverUserID, ApproverRole, Action, Comments, IPAddress)
             VALUES ($1, $2, $3, $4, $5, $6, $7)`,
            [prid, pr.currentstep, approverUserId, approver.role, action, comments, ipAddress]
        );

        if (action === 'Rejected') {
            // Update PR to rejected status
            await pool.query(
                `UPDATE PurchaseRequisitions
                 SET Status = 'Rejected', RejectionReason = $1
                 WHERE PRID = $2`,
                [comments, prid]
            );

            // Send rejection email to initiator
            await emailService.sendRejectionNotification(
                pr.requestedbyemail,
                pr.requestedbyname,
                pr.prnumber,
                approver.fullname,
                comments
            );
        } else if (action === 'Approved') {
            // Get next approver
            const nextApprover = await this.getNextApprover(
                prid,
                pr.requisitiontype,
                pr.allocationtype,
                pr.allocationcode,
                pr.currentstep
            );

            if (nextApprover) {
                // Move to next approval step
                const statusMap: { [key: string]: string } = {
                    'ProjectManager': 'PendingPMApproval',
                    'CostCenterManager': 'PendingCCMApproval',
                    'OperationsManager': 'PendingOMApproval',
                    'FinanceManager': 'PendingFMApproval',
                    'GeneralManager': 'PendingGMApproval'
                };

                const newStatus = statusMap[nextApprover.role] || 'Pending';

                await pool.query(
                    `UPDATE PurchaseRequisitions
                     SET Status = $1, CurrentStep = $2, CurrentApproverUserID = $3
                     WHERE PRID = $4`,
                    [newStatus, pr.currentstep + 1, nextApprover.userId, prid]
                );

                // Send email to next approver
                await this.sendApprovalEmail(prid, nextApprover.userId);
            } else {
                // Final approval, mark as approved
                await pool.query(
                    `UPDATE PurchaseRequisitions
                     SET Status = 'Approved', CurrentStep = $1, CurrentApproverUserID = NULL
                     WHERE PRID = $2`,
                    [pr.currentstep + 1, prid]
                );

                // Send approval confirmation to initiator
                await emailService.sendApprovalConfirmation(
                    pr.requestedbyemail,
                    pr.requestedbyname,
                    pr.prnumber
                );
            }
        }
    }

    private async sendApprovalEmail(prid: number, approverUserId: number): Promise<void> {
        // Get PR with all details
        const query = `
            SELECT
                pr.*,
                u_req.FullName as RequestedByName,
                u_req.Email as RequestedByEmail,
                u_apr.FullName as ApproverName,
                u_apr.Email as ApproverEmail
            FROM PurchaseRequisitions pr
            JOIN Users u_req ON pr.RequestedByUserID = u_req.UserID
            LEFT JOIN Users u_apr ON pr.CurrentApproverUserID = u_apr.UserID
            WHERE pr.PRID = $1
        `;

        const prResult = await pool.query(query, [prid]);
        const pr = prResult.rows[0];

        // Get PR lines
        const linesQuery = `SELECT * FROM PurchaseRequisitionLines WHERE PRID = $1 ORDER BY LineNum`;
        const linesResult = await pool.query(linesQuery, [prid]);

        // Get attachments
        const attachmentsQuery = `SELECT * FROM PRAttachments WHERE PRID = $1`;
        const attachmentsResult = await pool.query(attachmentsQuery, [prid]);

        // Get approval history
        const historyQuery = `
            SELECT ah.*, u.FullName as ApproverName
            FROM PRApprovalHistory ah
            JOIN Users u ON ah.ApproverUserID = u.UserID
            WHERE ah.PRID = $1
            ORDER BY ah.ActionDate DESC
        `;
        const historyResult = await pool.query(historyQuery, [prid]);

        // For budget status, we'll pass an empty array here
        // In production, you'd fetch this from the budget service
        const budgetStatus: any[] = [];

        const prData = {
            prNumber: pr.prnumber,
            prDate: pr.prdate,
            requestedBy: pr.requestedbyname,
            requiredDate: pr.requireddate,
            allocationType: pr.allocationtype,
            allocationCode: pr.allocationcode,
            allocationName: pr.allocationname || pr.allocationcode,
            totalAmount: parseFloat(pr.totalamount),
            currency: pr.currency,
            remarks: pr.remarks || '',
            lines: linesResult.rows,
            attachments: attachmentsResult.rows,
            budgetStatus: budgetStatus,
            approvalHistory: historyResult.rows
        };

        await emailService.sendApprovalNotification(
            pr.approveremail,
            pr.approvername,
            prData,
            prid,
            approverUserId,
            pr.currentstep
        );
    }

    async getWorkflowStatus(prid: number): Promise<WorkflowStatus> {
        // Get PR details
        const prQuery = `SELECT * FROM PurchaseRequisitions WHERE PRID = $1`;
        const prResult = await pool.query(prQuery, [prid]);
        const pr = prResult.rows[0];

        if (!pr) {
            throw new Error('Purchase Requisition not found');
        }

        // Get workflow steps
        const workflows = await this.getWorkflowSteps(
            pr.requisitiontype,
            pr.allocationtype
        );

        // Get approval history
        const historyQuery = `
            SELECT ah.*, u.FullName as ApproverName, u.Email as ApproverEmail
            FROM PRApprovalHistory ah
            JOIN Users u ON ah.ApproverUserID = u.UserID
            WHERE ah.PRID = $1
            ORDER BY ah.StepNumber ASC
        `;
        const historyResult = await pool.query(historyQuery, [prid]);
        const history = historyResult.rows;

        // Build approval steps
        const steps: ApprovalStep[] = workflows.map((workflow) => {
            const historyItem = history.find(h => h.stepnumber === workflow.stepnumber);

            return {
                stepNumber: workflow.stepnumber,
                approverRole: workflow.approverrole,
                approverUserId: historyItem?.approveruserid,
                approverName: historyItem?.approvername,
                approverEmail: historyItem?.approveremail,
                status: historyItem ? (
                    historyItem.action === 'Approved' ? 'Approved' :
                    historyItem.action === 'Rejected' ? 'Rejected' : 'Pending'
                ) : (workflow.stepnumber === pr.currentstep ? 'Pending' : 'Skipped'),
                actionDate: historyItem?.actiondate,
                comments: historyItem?.comments
            };
        });

        return {
            prid: prid,
            currentStep: pr.currentstep,
            totalSteps: workflows.length,
            steps: steps,
            canCancel: pr.currentstep === 0 && pr.status === 'Draft',
            canEdit: pr.currentstep === 0 && pr.status === 'Draft'
        };
    }
}

export default new WorkflowService();
