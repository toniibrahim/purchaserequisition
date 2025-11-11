import nodemailer, { Transporter } from 'nodemailer';
import crypto from 'crypto';
import pool from '../config/database';
import { emailConfig } from '../config/email';

interface PREmailData {
    prNumber: string;
    prDate: string;
    requestedBy: string;
    requiredDate: string;
    allocationType: string;
    allocationCode: string;
    allocationName: string;
    totalAmount: number;
    currency: string;
    remarks: string;
    lines: Array<any>;
    attachments: Array<any>;
    budgetStatus: Array<any>;
    approvalHistory: Array<any>;
}

class EmailService {
    private transporter: Transporter;
    private appBaseURL: string;

    constructor() {
        this.transporter = nodemailer.createTransport({
            host: emailConfig.host,
            port: emailConfig.port,
            secure: emailConfig.secure,
            auth: emailConfig.auth,
        });

        this.appBaseURL = process.env.APP_BASE_URL || 'http://localhost:3000';
    }

    async generateApprovalToken(
        prId: number,
        approverUserId: number,
        stepNumber: number
    ): Promise<string> {
        // Generate unique token
        const tokenData = {
            prId,
            approverUserId,
            stepNumber,
            timestamp: Date.now(),
            random: crypto.randomBytes(16).toString('hex')
        };

        const token = Buffer.from(JSON.stringify(tokenData))
            .toString('base64')
            .replace(/\+/g, '-')
            .replace(/\//g, '_')
            .replace(/=/g, '');

        // Store token in database
        const expiryDate = new Date();
        expiryDate.setDate(expiryDate.getDate() + 7); // Expire in 7 days

        await pool.query(
            `INSERT INTO ApprovalTokens (Token, PRID, ApproverUserID, StepNumber, ExpiryDate)
             VALUES ($1, $2, $3, $4, $5)`,
            [token, prId, approverUserId, stepNumber, expiryDate]
        );

        return token;
    }

    async sendApprovalNotification(
        approverEmail: string,
        approverName: string,
        prData: PREmailData,
        prId: number,
        approverUserId: number,
        stepNumber: number
    ): Promise<void> {
        const token = await this.generateApprovalToken(prId, approverUserId, stepNumber);
        const approvalLink = `${this.appBaseURL}/approval/${token}`;

        const emailBody = this.buildApprovalEmailHTML(
            approverName,
            prData,
            approvalLink
        );

        const mailOptions = {
            from: `"${emailConfig.fromName}" <${emailConfig.fromEmail}>`,
            to: approverEmail,
            subject: `Action Required: Purchase Requisition ${prData.prNumber} - ${prData.allocationType}`,
            html: emailBody,
        };

        try {
            await this.transporter.sendMail(mailOptions);
            console.log(`✓ Approval email sent to ${approverEmail} for PR ${prData.prNumber}`);
        } catch (error) {
            console.error('Error sending approval email:', error);
            throw error;
        }
    }

    private buildApprovalEmailHTML(
        approverName: string,
        prData: PREmailData,
        approvalLink: string
    ): string {
        const lineItemsHTML = prData.lines.map(line => `
            <tr>
                <td>${line.itemcode || ''}</td>
                <td>${line.itemdescription}</td>
                <td>${line.quantity}</td>
                <td>${line.uomcode || ''}</td>
                <td>${prData.currency} ${parseFloat(line.unitprice).toFixed(2)}</td>
                <td>${prData.currency} ${parseFloat(line.linetotal).toFixed(2)}</td>
                <td>${line.accountcode}</td>
            </tr>
        `).join('');

        const attachmentsHTML = prData.attachments.map(att => `
            <li>${att.filename} (${(att.filesize / 1024).toFixed(2)} KB)</li>
        `).join('');

        const budgetStatusHTML = prData.budgetStatus.map(budget => {
            const statusColor = budget.isExceeded ? '#ff0000' : '#00aa00';
            return `
                <tr>
                    <td>${budget.accountCode}</td>
                    <td>${prData.currency} ${budget.available.toFixed(2)}</td>
                    <td>${prData.currency} ${budget.consumed.toFixed(2)}</td>
                    <td>${prData.currency} ${budget.pending.toFixed(2)}</td>
                    <td>${prData.currency} ${(budget.available - budget.consumed - budget.pending).toFixed(2)}</td>
                    <td>${prData.currency} ${budget.requested.toFixed(2)}</td>
                    <td style="color: ${statusColor}; font-weight: bold;">
                        ${prData.currency} ${budget.balance.toFixed(2)}
                    </td>
                </tr>
            `;
        }).join('');

        const approvalHistoryHTML = prData.approvalHistory.map(approval => `
            <tr>
                <td>${approval.stepnumber}</td>
                <td>${approval.approvername || 'N/A'}</td>
                <td>${approval.action}</td>
                <td>${new Date(approval.actiondate).toLocaleString()}</td>
                <td>${approval.comments || '-'}</td>
            </tr>
        `).join('');

        const companyName = process.env.COMPANY_NAME || 'Your Company Name';

        return `
<!DOCTYPE html>
<html>
<head>
    <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .header { background-color: #0066cc; color: white; padding: 20px; text-align: center; }
        .content { padding: 20px; background-color: #f9f9f9; }
        .details-table {
            width: 100%;
            border-collapse: collapse;
            margin: 20px 0;
            background-color: white;
        }
        .details-table th, .details-table td {
            border: 1px solid #ddd;
            padding: 12px;
            text-align: left;
        }
        .details-table th {
            background-color: #0066cc;
            color: white;
            font-weight: bold;
        }
        .info-table {
            width: 100%;
            margin: 20px 0;
            background-color: white;
        }
        .info-table td {
            padding: 10px;
            border-bottom: 1px solid #eee;
        }
        .info-table td:first-child {
            font-weight: bold;
            width: 30%;
            background-color: #f5f5f5;
        }
        .button {
            background-color: #0066cc;
            color: white !important;
            padding: 15px 30px;
            text-decoration: none;
            border-radius: 5px;
            display: inline-block;
            margin: 20px 0;
            font-weight: bold;
        }
        .button:hover {
            background-color: #0052a3;
        }
        .footer {
            background-color: #333;
            color: white;
            padding: 15px;
            font-size: 12px;
            text-align: center;
        }
        h2 {
            color: #0066cc;
            border-bottom: 2px solid #0066cc;
            padding-bottom: 10px;
        }
        h3 {
            color: #0066cc;
            margin-top: 25px;
        }
        .highlight {
            background-color: #ffffcc;
            padding: 15px;
            border-left: 4px solid #ffcc00;
            margin: 20px 0;
        }
    </style>
</head>
<body>
    <div class="header">
        <h1>Purchase Requisition Approval Required</h1>
    </div>

    <div class="content">
        <p>Dear <strong>${approverName}</strong>,</p>

        <div class="highlight">
            <p style="margin: 0; font-size: 16px;">
                A purchase requisition requires your approval. Please review the details below and take action.
            </p>
        </div>

        <h2>Requisition Summary</h2>
        <table class="info-table">
            <tr>
                <td>PR Number</td>
                <td><strong>${prData.prNumber}</strong></td>
            </tr>
            <tr>
                <td>Requisition Type</td>
                <td>${prData.allocationType}</td>
            </tr>
            <tr>
                <td>Requested By</td>
                <td>${prData.requestedBy}</td>
            </tr>
            <tr>
                <td>Request Date</td>
                <td>${new Date(prData.prDate).toLocaleDateString()}</td>
            </tr>
            <tr>
                <td>Required Date</td>
                <td>${new Date(prData.requiredDate).toLocaleDateString()}</td>
            </tr>
            <tr>
                <td>Allocation</td>
                <td><strong>${prData.allocationType}: ${prData.allocationCode} - ${prData.allocationName}</strong></td>
            </tr>
            <tr>
                <td>Total Amount</td>
                <td><strong style="color: #0066cc; font-size: 18px;">${prData.currency} ${prData.totalAmount.toFixed(2)}</strong></td>
            </tr>
            <tr>
                <td>Remarks</td>
                <td>${prData.remarks || 'N/A'}</td>
            </tr>
        </table>

        <h3>Line Items</h3>
        <table class="details-table">
            <thead>
                <tr>
                    <th>Item Code</th>
                    <th>Description</th>
                    <th>Quantity</th>
                    <th>UoM</th>
                    <th>Unit Price</th>
                    <th>Total</th>
                    <th>Account</th>
                </tr>
            </thead>
            <tbody>
                ${lineItemsHTML}
            </tbody>
        </table>

        ${prData.attachments.length > 0 ? `
            <h3>Attachments (${prData.attachments.length})</h3>
            <ul>
                ${attachmentsHTML}
            </ul>
        ` : ''}

        <h3>Budget Status</h3>
        <table class="details-table">
            <thead>
                <tr>
                    <th>Account</th>
                    <th>Budget</th>
                    <th>Consumed</th>
                    <th>Pending</th>
                    <th>Available</th>
                    <th>This Request</th>
                    <th>Balance After</th>
                </tr>
            </thead>
            <tbody>
                ${budgetStatusHTML}
            </tbody>
        </table>

        ${prData.approvalHistory.length > 0 ? `
            <h3>Approval History</h3>
            <table class="details-table">
                <thead>
                    <tr>
                        <th>Step</th>
                        <th>Approver</th>
                        <th>Action</th>
                        <th>Date</th>
                        <th>Comments</th>
                    </tr>
                </thead>
                <tbody>
                    ${approvalHistoryHTML}
                </tbody>
            </table>
        ` : ''}

        <center style="margin: 40px 0;">
            <a href="${approvalLink}" class="button">CLICK HERE TO REVIEW AND APPROVE</a>
        </center>

        <p style="color: #666; font-size: 14px;">
            <strong>Important Notes:</strong><br>
            • This approval link is unique and secure<br>
            • The link will expire in 7 days<br>
            • You can also approve through the PR system dashboard
        </p>
    </div>

    <div class="footer">
        <p><strong>Purchase Requisition System</strong></p>
        <p>This is an automated email. Please do not reply to this message.</p>
        <p>For questions or support, please contact the procurement department.</p>
        <p>© 2025 ${companyName} - All rights reserved</p>
    </div>
</body>
</html>
        `;
    }

    async sendRejectionNotification(
        initiatorEmail: string,
        initiatorName: string,
        prNumber: string,
        rejectedBy: string,
        rejectionReason: string
    ): Promise<void> {
        const companyName = process.env.COMPANY_NAME || 'Your Company Name';

        const mailOptions = {
            from: `"${emailConfig.fromName}" <${emailConfig.fromEmail}>`,
            to: initiatorEmail,
            subject: `Purchase Requisition ${prNumber} - Rejected`,
            html: `
<!DOCTYPE html>
<html>
<head>
    <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .header { background-color: #cc0000; color: white; padding: 20px; text-align: center; }
        .content { padding: 20px; background-color: #f9f9f9; }
        .rejection-box {
            background-color: #fff3cd;
            padding: 15px;
            border-left: 4px solid #ffc107;
            margin: 20px 0;
        }
        .footer {
            background-color: #333;
            color: white;
            padding: 15px;
            font-size: 12px;
            text-align: center;
        }
    </style>
</head>
<body>
    <div class="header">
        <h1>Purchase Requisition Rejected</h1>
    </div>
    <div class="content">
        <p>Dear <strong>${initiatorName}</strong>,</p>
        <p>Your purchase requisition <strong>${prNumber}</strong> has been rejected.</p>
        <p><strong>Rejected By:</strong> ${rejectedBy}</p>
        <p><strong>Reason:</strong></p>
        <div class="rejection-box">
            ${rejectionReason}
        </div>
        <p>You can review and resubmit the requisition if needed.</p>
    </div>
    <div class="footer">
        <p>© 2025 ${companyName} - All rights reserved</p>
    </div>
</body>
</html>
            `,
        };

        await this.transporter.sendMail(mailOptions);
        console.log(`✓ Rejection email sent to ${initiatorEmail}`);
    }

    async sendApprovalConfirmation(
        initiatorEmail: string,
        initiatorName: string,
        prNumber: string
    ): Promise<void> {
        const companyName = process.env.COMPANY_NAME || 'Your Company Name';

        const mailOptions = {
            from: `"${emailConfig.fromName}" <${emailConfig.fromEmail}>`,
            to: initiatorEmail,
            subject: `Purchase Requisition ${prNumber} - Approved`,
            html: `
<!DOCTYPE html>
<html>
<head>
    <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .header { background-color: #00aa00; color: white; padding: 20px; text-align: center; }
        .content { padding: 20px; background-color: #f9f9f9; }
        .footer {
            background-color: #333;
            color: white;
            padding: 15px;
            font-size: 12px;
            text-align: center;
        }
    </style>
</head>
<body>
    <div class="header">
        <h1>Purchase Requisition Approved</h1>
    </div>
    <div class="content">
        <p>Dear <strong>${initiatorName}</strong>,</p>
        <p>Your purchase requisition <strong>${prNumber}</strong> has been fully approved and is now ready for purchase order creation.</p>
        <p>The procurement team will process this requisition shortly.</p>
    </div>
    <div class="footer">
        <p>© 2025 ${companyName} - All rights reserved</p>
    </div>
</body>
</html>
            `,
        };

        await this.transporter.sendMail(mailOptions);
        console.log(`✓ Approval confirmation email sent to ${initiatorEmail}`);
    }

    async verifyTransporter(): Promise<boolean> {
        try {
            await this.transporter.verify();
            console.log('✓ Email service is ready');
            return true;
        } catch (error) {
            console.error('Email service verification failed:', error);
            return false;
        }
    }
}

export default new EmailService();
