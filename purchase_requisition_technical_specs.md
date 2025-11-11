# Purchase Requisition System - Technical Specifications & Code Examples

## Quick Start Architecture

### Recommended Technology Stack

**Backend: Node.js + Express + TypeScript**
```
Backend Structure:
├── src/
│   ├── config/
│   │   ├── database.ts
│   │   ├── sapb1.ts
│   │   └── email.ts
│   ├── models/
│   │   ├── user.model.ts
│   │   ├── purchaseRequisition.model.ts
│   │   ├── budget.model.ts
│   │   └── approval.model.ts
│   ├── controllers/
│   │   ├── auth.controller.ts
│   │   ├── pr.controller.ts
│   │   ├── approval.controller.ts
│   │   └── budget.controller.ts
│   ├── services/
│   │   ├── sapb1.service.ts
│   │   ├── email.service.ts
│   │   ├── budget.service.ts
│   │   └── workflow.service.ts
│   ├── middleware/
│   │   ├── auth.middleware.ts
│   │   ├── validation.middleware.ts
│   │   └── error.middleware.ts
│   ├── routes/
│   │   ├── auth.routes.ts
│   │   ├── pr.routes.ts
│   │   ├── approval.routes.ts
│   │   └── budget.routes.ts
│   ├── utils/
│   │   ├── logger.ts
│   │   ├── encryption.ts
│   │   └── validator.ts
│   └── app.ts
├── package.json
└── tsconfig.json
```

**Frontend: React + TypeScript + Material-UI**
```
Frontend Structure:
├── src/
│   ├── components/
│   │   ├── common/
│   │   │   ├── DataGrid.tsx
│   │   │   ├── FileUpload.tsx
│   │   │   └── DatePicker.tsx
│   │   ├── pr/
│   │   │   ├── PRForm.tsx
│   │   │   ├── PRLineItems.tsx
│   │   │   └── PRDetails.tsx
│   │   ├── approval/
│   │   │   ├── ApprovalInbox.tsx
│   │   │   ├── ApprovalPage.tsx
│   │   │   └── ApprovalHistory.tsx
│   │   └── budget/
│   │       ├── BudgetStatus.tsx
│   │       └── BudgetManagement.tsx
│   ├── services/
│   │   ├── api.service.ts
│   │   ├── pr.service.ts
│   │   └── auth.service.ts
│   ├── store/
│   │   ├── authSlice.ts
│   │   ├── prSlice.ts
│   │   └── store.ts
│   ├── pages/
│   │   ├── Dashboard.tsx
│   │   ├── CreatePR.tsx
│   │   ├── Inbox.tsx
│   │   ├── InProgress.tsx
│   │   └── Completed.tsx
│   ├── hooks/
│   │   ├── useAuth.ts
│   │   ├── usePR.ts
│   │   └── useBudget.ts
│   └── App.tsx
├── package.json
└── tsconfig.json
```

---

## Code Examples

### 1. SAP B1 Service Layer Integration

**sapb1.service.ts**
```typescript
import axios, { AxiosInstance } from 'axios';
import NodeCache from 'node-cache';

interface SAPConfig {
    baseURL: string;
    companyDB: string;
    username: string;
    password: string;
}

interface SAPSession {
    sessionId: string;
    sessionTimeout: number;
    lastActivity: Date;
}

class SAPB1Service {
    private axiosInstance: AxiosInstance;
    private config: SAPConfig;
    private session: SAPSession | null = null;
    private cache: NodeCache;

    constructor(config: SAPConfig) {
        this.config = config;
        this.axiosInstance = axios.create({
            baseURL: config.baseURL,
            timeout: 30000,
            headers: {
                'Content-Type': 'application/json',
            },
        });
        
        // Cache with 30 minute TTL
        this.cache = new NodeCache({ stdTTL: 1800 });

        // Response interceptor for session management
        this.axiosInstance.interceptors.response.use(
            (response) => response,
            async (error) => {
                if (error.response?.status === 401) {
                    // Session expired, re-login
                    await this.login();
                    // Retry the request
                    return this.axiosInstance.request(error.config);
                }
                return Promise.reject(error);
            }
        );
    }

    async login(): Promise<void> {
        try {
            const response = await axios.post(`${this.config.baseURL}/Login`, {
                CompanyDB: this.config.companyDB,
                UserName: this.config.username,
                Password: this.config.password,
            });

            this.session = {
                sessionId: response.data.SessionId,
                sessionTimeout: response.data.SessionTimeout,
                lastActivity: new Date(),
            };

            // Set session cookie for subsequent requests
            this.axiosInstance.defaults.headers.common['Cookie'] = 
                `B1SESSION=${this.session.sessionId}`;
                
            console.log('SAP B1 login successful');
        } catch (error) {
            console.error('SAP B1 login failed:', error);
            throw new Error('Failed to connect to SAP B1');
        }
    }

    private async ensureSession(): Promise<void> {
        if (!this.session) {
            await this.login();
        } else {
            // Check if session is about to expire (5 minutes before timeout)
            const now = new Date();
            const sessionAge = (now.getTime() - this.session.lastActivity.getTime()) / 1000 / 60;
            
            if (sessionAge > (this.session.sessionTimeout - 5)) {
                await this.login();
            }
        }
        
        if (this.session) {
            this.session.lastActivity = new Date();
        }
    }

    async getItems(filter?: string): Promise<any[]> {
        const cacheKey = `items_${filter || 'all'}`;
        const cached = this.cache.get(cacheKey);
        
        if (cached) {
            return cached as any[];
        }

        await this.ensureSession();

        try {
            let url = '/Items?$select=ItemCode,ItemName,ItemsGroupCode,ItemPrices,InventoryUOM';
            
            if (filter) {
                url += `&$filter=${filter}`;
            } else {
                url += '&$filter=Frozen eq \'tNO\' and ItemType eq \'itItems\'';
            }

            const response = await this.axiosInstance.get(url);
            const items = response.data.value;
            
            this.cache.set(cacheKey, items);
            return items;
        } catch (error) {
            console.error('Error fetching items:', error);
            throw error;
        }
    }

    async getServiceItems(): Promise<any[]> {
        const cacheKey = 'service_items';
        const cached = this.cache.get(cacheKey);
        
        if (cached) {
            return cached as any[];
        }

        await this.ensureSession();

        try {
            const url = '/Items?$select=ItemCode,ItemName,ItemsGroupCode,ItemPrices' +
                       '&$filter=Frozen eq \'tNO\' and ItemType eq \'itService\'';

            const response = await this.axiosInstance.get(url);
            const items = response.data.value;
            
            this.cache.set(cacheKey, items);
            return items;
        } catch (error) {
            console.error('Error fetching service items:', error);
            throw error;
        }
    }

    async getProjects(): Promise<any[]> {
        const cacheKey = 'projects';
        const cached = this.cache.get(cacheKey);
        
        if (cached) {
            return cached as any[];
        }

        await this.ensureSession();

        try {
            const response = await this.axiosInstance.get(
                '/Projects?$select=Code,Name,Active&$filter=Active eq \'tYES\''
            );
            const projects = response.data.value;
            
            this.cache.set(cacheKey, projects);
            return projects;
        } catch (error) {
            console.error('Error fetching projects:', error);
            throw error;
        }
    }

    async getChartOfAccounts(): Promise<any[]> {
        const cacheKey = 'chart_of_accounts';
        const cached = this.cache.get(cacheKey);
        
        if (cached) {
            return cached as any[];
        }

        await this.ensureSession();

        try {
            const response = await this.axiosInstance.get(
                '/ChartOfAccounts?$select=Code,Name,ActiveAccount&$filter=ActiveAccount eq \'tYes\''
            );
            const accounts = response.data.value;
            
            this.cache.set(cacheKey, accounts);
            return accounts;
        } catch (error) {
            console.error('Error fetching chart of accounts:', error);
            throw error;
        }
    }

    async createPurchaseOrder(poData: any): Promise<any> {
        await this.ensureSession();

        try {
            const response = await this.axiosInstance.post('/PurchaseOrders', poData);
            return response.data;
        } catch (error: any) {
            console.error('Error creating purchase order:', error.response?.data || error);
            throw new Error(error.response?.data?.error?.message?.value || 'Failed to create PO in SAP B1');
        }
    }

    async getPurchaseOrder(docEntry: number): Promise<any> {
        await this.ensureSession();

        try {
            const response = await this.axiosInstance.get(`/PurchaseOrders(${docEntry})`);
            return response.data;
        } catch (error) {
            console.error('Error fetching purchase order:', error);
            throw error;
        }
    }

    async getBusinessPartners(cardType: string = 'cSupplier'): Promise<any[]> {
        const cacheKey = `bp_${cardType}`;
        const cached = this.cache.get(cacheKey);
        
        if (cached) {
            return cached as any[];
        }

        await this.ensureSession();

        try {
            const response = await this.axiosInstance.get(
                `/BusinessPartners?$select=CardCode,CardName,CardType&$filter=CardType eq '${cardType}' and Frozen eq 'tNO'`
            );
            const bps = response.data.value;
            
            this.cache.set(cacheKey, bps);
            return bps;
        } catch (error) {
            console.error('Error fetching business partners:', error);
            throw error;
        }
    }

    clearCache(): void {
        this.cache.flushAll();
    }
}

export default SAPB1Service;
```

---

### 2. Budget Service with Consumption Calculation

**budget.service.ts**
```typescript
import { Pool } from 'pg';
import SAPB1Service from './sapb1.service';

interface BudgetCheck {
    accountCode: string;
    available: number;
    consumed: number;
    pending: number;
    requested: number;
    balance: number;
    isExceeded: boolean;
}

class BudgetService {
    private db: Pool;
    private sapService: SAPB1Service;

    constructor(db: Pool, sapService: SAPB1Service) {
        this.db = db;
        this.sapService = sapService;
    }

    async checkBudget(
        allocationType: string,
        allocationCode: string,
        lines: Array<{accountCode: string; amount: number}>,
        currentPRID?: number
    ): Promise<BudgetCheck[]> {
        const results: BudgetCheck[] = [];

        // Get fiscal year
        const fiscalYear = new Date().getFullYear();

        for (const line of lines) {
            // Step 1: Get Available Budget
            const budgetQuery = `
                SELECT BudgetAmount
                FROM BudgetMaster
                WHERE FiscalYear = $1
                  AND AllocationType = $2
                  AND AllocationCode = $3
                  AND AccountCode = $4
                  AND Active = TRUE
                  AND CURRENT_DATE BETWEEN StartDate AND EndDate
            `;
            
            const budgetResult = await this.db.query(budgetQuery, [
                fiscalYear,
                allocationType,
                allocationCode,
                line.accountCode
            ]);

            if (budgetResult.rows.length === 0) {
                throw new Error(
                    `No budget defined for ${allocationType} ${allocationCode}, Account ${line.accountCode}`
                );
            }

            const availableBudget = parseFloat(budgetResult.rows[0].budgetamount);

            // Step 2: Calculate Consumed Budget from SAP B1
            const consumedFromSAP = await this.getConsumedFromSAP(
                allocationType,
                allocationCode,
                line.accountCode
            );

            // Step 3: Calculate Pending Requisitions
            const pendingQuery = `
                SELECT COALESCE(SUM(LineTotal), 0) as pending_total
                FROM PurchaseRequisitionLines PRL
                JOIN PurchaseRequisitions PR ON PRL.PRID = PR.PRID
                WHERE PR.AllocationType = $1
                  AND PR.AllocationCode = $2
                  AND PRL.AccountCode = $3
                  AND PR.Status IN ('Pending', 'Approved', 'PartiallyApproved')
                  AND ($4::INT IS NULL OR PR.PRID != $4)
            `;
            
            const pendingResult = await this.db.query(pendingQuery, [
                allocationType,
                allocationCode,
                line.accountCode,
                currentPRID || null
            ]);

            const pendingAmount = parseFloat(pendingResult.rows[0].pending_total);

            // Step 4: Calculate Budget Status
            const totalConsumed = consumedFromSAP + pendingAmount;
            const balance = availableBudget - totalConsumed - line.amount;
            const isExceeded = balance < 0;

            results.push({
                accountCode: line.accountCode,
                available: availableBudget,
                consumed: consumedFromSAP,
                pending: pendingAmount,
                requested: line.amount,
                balance: balance,
                isExceeded: isExceeded
            });
        }

        return results;
    }

    private async getConsumedFromSAP(
        allocationType: string,
        allocationCode: string,
        accountCode: string
    ): Promise<number> {
        try {
            let totalConsumed = 0;
            const projectField = allocationType === 'Project' ? 'ProjectCode' : 'CostingCode';

            // Get open Purchase Orders
            const poFilter = `${projectField} eq '${allocationCode}' and DocStatus eq 'O'`;
            const poResponse = await this.sapService.getItems(
                `/PurchaseOrders?$filter=${poFilter}&$expand=DocumentLines`
            );

            if (poResponse) {
                for (const po of poResponse) {
                    for (const line of po.DocumentLines || []) {
                        if (line.AccountCode === accountCode) {
                            const openQty = line.Quantity - (line.DeliveredQuantity || 0);
                            totalConsumed += openQty * line.UnitPrice;
                        }
                    }
                }
            }

            // Get Goods Receipt POs not invoiced (simplified)
            // In real implementation, query GRPO documents from SAP B1

            // Get open AP Invoices
            const invoiceFilter = `${projectField} eq '${allocationCode}' and DocStatus eq 'O'`;
            const invoiceResponse = await this.sapService.getItems(
                `/PurchaseInvoices?$filter=${invoiceFilter}&$expand=DocumentLines`
            );

            if (invoiceResponse) {
                for (const invoice of invoiceResponse) {
                    for (const line of invoice.DocumentLines || []) {
                        if (line.AccountCode === accountCode) {
                            totalConsumed += line.LineTotal;
                        }
                    }
                }
            }

            return totalConsumed;
        } catch (error) {
            console.error('Error calculating consumed budget from SAP:', error);
            // Return 0 if unable to fetch from SAP, don't block the process
            return 0;
        }
    }

    async createBudget(budgetData: any): Promise<any> {
        const query = `
            INSERT INTO BudgetMaster (
                FiscalYear, AllocationType, AllocationCode, AccountCode,
                BudgetAmount, StartDate, EndDate, CreatedBy
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            ON CONFLICT (FiscalYear, AllocationType, AllocationCode, AccountCode)
            DO UPDATE SET
                BudgetAmount = EXCLUDED.BudgetAmount,
                StartDate = EXCLUDED.StartDate,
                EndDate = EXCLUDED.EndDate,
                LastModifiedDate = CURRENT_TIMESTAMP
            RETURNING *
        `;

        const result = await this.db.query(query, [
            budgetData.fiscalYear,
            budgetData.allocationType,
            budgetData.allocationCode,
            budgetData.accountCode,
            budgetData.budgetAmount,
            budgetData.startDate,
            budgetData.endDate,
            budgetData.createdBy
        ]);

        return result.rows[0];
    }
}

export default BudgetService;
```

---

### 3. Email Service with Notifications

**email.service.ts**
```typescript
import nodemailer, { Transporter } from 'nodemailer';
import crypto from 'crypto';
import { Pool } from 'pg';

interface EmailConfig {
    host: string;
    port: number;
    secure: boolean;
    auth: {
        user: string;
        pass: string;
    };
}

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
    private db: Pool;
    private appBaseURL: string;

    constructor(config: EmailConfig, db: Pool, appBaseURL: string) {
        this.transporter = nodemailer.createTransport(config);
        this.db = db;
        this.appBaseURL = appBaseURL;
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

        await this.db.query(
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
            from: '"Purchase Requisition System" <noreply@company.com>',
            to: approverEmail,
            subject: `Action Required: Purchase Requisition ${prData.prNumber} - ${prData.allocationType}`,
            html: emailBody,
        };

        try {
            await this.transporter.sendMail(mailOptions);
            console.log(`Approval email sent to ${approverEmail} for PR ${prData.prNumber}`);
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
                <td>${line.itemCode || ''}</td>
                <td>${line.description}</td>
                <td>${line.quantity}</td>
                <td>${line.uom}</td>
                <td>${prData.currency} ${line.unitPrice.toFixed(2)}</td>
                <td>${prData.currency} ${line.lineTotal.toFixed(2)}</td>
                <td>${line.accountCode}</td>
            </tr>
        `).join('');

        const attachmentsHTML = prData.attachments.map(att => `
            <li>${att.fileName} (${(att.fileSize / 1024).toFixed(2)} KB)</li>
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
                <td>${approval.stepNumber}</td>
                <td>${approval.approverName}</td>
                <td>${approval.action}</td>
                <td>${new Date(approval.actionDate).toLocaleString()}</td>
                <td>${approval.comments || '-'}</td>
            </tr>
        `).join('');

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
        <p>© 2025 Your Company Name - All rights reserved</p>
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
        const mailOptions = {
            from: '"Purchase Requisition System" <noreply@company.com>',
            to: initiatorEmail,
            subject: `Purchase Requisition ${prNumber} - Rejected`,
            html: `
                <h2>Purchase Requisition Rejected</h2>
                <p>Dear ${initiatorName},</p>
                <p>Your purchase requisition <strong>${prNumber}</strong> has been rejected.</p>
                <p><strong>Rejected By:</strong> ${rejectedBy}</p>
                <p><strong>Reason:</strong></p>
                <div style="background-color: #fff3cd; padding: 15px; border-left: 4px solid #ffc107;">
                    ${rejectionReason}
                </div>
                <p>You can review and resubmit the requisition if needed.</p>
            `,
        };

        await this.transporter.sendMail(mailOptions);
    }

    async sendApprovalConfirmation(
        initiatorEmail: string,
        initiatorName: string,
        prNumber: string
    ): Promise<void> {
        const mailOptions = {
            from: '"Purchase Requisition System" <noreply@company.com>',
            to: initiatorEmail,
            subject: `Purchase Requisition ${prNumber} - Approved`,
            html: `
                <h2>Purchase Requisition Approved</h2>
                <p>Dear ${initiatorName},</p>
                <p>Your purchase requisition <strong>${prNumber}</strong> has been fully approved and is now ready for purchase order creation.</p>
                <p>The procurement team will process this requisition shortly.</p>
            `,
        };

        await this.transporter.sendMail(mailOptions);
    }
}

export default EmailService;
```

---

### 4. Frontend PR Form Component Example

**PRForm.tsx**
```typescript
import React, { useState, useEffect } from 'react';
import {
    Box,
    Button,
    TextField,
    Select,
    MenuItem,
    FormControl,
    InputLabel,
    RadioGroup,
    FormControlLabel,
    Radio,
    Grid,
    Paper,
    Typography,
    IconButton,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableRow,
    Alert,
    CircularProgress
} from '@mui/material';
import { Add as AddIcon, Delete as DeleteIcon } from '@mui/icons-material';
import { DatePicker } from '@mui/x-date-pickers';
import { useFormik } from 'formik';
import * as Yup from 'yup';
import api from '../services/api.service';

interface LineItem {
    itemCode: string;
    description: string;
    quantity: number;
    uom: string;
    unitPrice: number;
    lineTotal: number;
    accountCode: string;
    lineRemarks: string;
}

const PRForm: React.FC = () => {
    const [requisitionType, setRequisitionType] = useState<string>('Inventory');
    const [allocationType, setAllocationType] = useState<string>('Project');
    const [items, setItems] = useState<any[]>([]);
    const [projects, setProjects] = useState<any[]>([]);
    const [costCenters, setCostCenters] = useState<any[]>([]);
    const [accounts, setAccounts] = useState<any[]>([]);
    const [lineItems, setLineItems] = useState<LineItem[]>([{
        itemCode: '',
        description: '',
        quantity: 1,
        uom: '',
        unitPrice: 0,
        lineTotal: 0,
        accountCode: '',
        lineRemarks: ''
    }]);
    const [budgetStatus, setBudgetStatus] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const [budgetError, setBudgetError] = useState<string>('');

    useEffect(() => {
        loadMasterData();
    }, [requisitionType]);

    const loadMasterData = async () => {
        try {
            // Load items based on type
            if (requisitionType === 'Inventory') {
                const response = await api.get('/sap/items');
                setItems(response.data);
            } else if (requisitionType === 'Service') {
                const response = await api.get('/sap/service-items');
                setItems(response.data);
            } else if (requisitionType === 'FixedAsset') {
                const response = await api.get('/sap/asset-classes');
                setItems(response.data);
            }

            // Load projects
            const projectsResponse = await api.get('/sap/projects');
            setProjects(projectsResponse.data);

            // Load cost centers
            const ccResponse = await api.get('/sap/cost-centers');
            setCostCenters(ccResponse.data);

            // Load chart of accounts
            const accountsResponse = await api.get('/sap/accounts');
            setAccounts(accountsResponse.data);
        } catch (error) {
            console.error('Error loading master data:', error);
        }
    };

    const formik = useFormik({
        initialValues: {
            requiredDate: new Date(),
            remarks: '',
            allocationCode: ''
        },
        validationSchema: Yup.object({
            requiredDate: Yup.date()
                .min(new Date(), 'Required date must be in the future')
                .required('Required date is required'),
            allocationCode: Yup.string().required('Project/Cost Center is required')
        }),
        onSubmit: async (values) => {
            await handleSubmit();
        }
    });

    const handleItemSelect = (index: number, itemCode: string) => {
        const selectedItem = items.find(item => item.ItemCode === itemCode);
        if (selectedItem) {
            const newLineItems = [...lineItems];
            newLineItems[index] = {
                ...newLineItems[index],
                itemCode: selectedItem.ItemCode,
                description: selectedItem.ItemName,
                uom: selectedItem.InventoryUOM || selectedItem.UoMCode,
                unitPrice: selectedItem.ItemPrices?.[0]?.Price || 0
            };
            newLineItems[index].lineTotal = 
                newLineItems[index].quantity * newLineItems[index].unitPrice;
            setLineItems(newLineItems);
        }
    };

    const handleLineChange = (index: number, field: keyof LineItem, value: any) => {
        const newLineItems = [...lineItems];
        newLineItems[index] = {
            ...newLineItems[index],
            [field]: value
        };
        
        // Recalculate line total
        if (field === 'quantity' || field === 'unitPrice') {
            newLineItems[index].lineTotal = 
                newLineItems[index].quantity * newLineItems[index].unitPrice;
        }
        
        setLineItems(newLineItems);
    };

    const addLine = () => {
        setLineItems([...lineItems, {
            itemCode: '',
            description: '',
            quantity: 1,
            uom: '',
            unitPrice: 0,
            lineTotal: 0,
            accountCode: '',
            lineRemarks: ''
        }]);
    };

    const deleteLine = (index: number) => {
        if (lineItems.length > 1) {
            const newLineItems = lineItems.filter((_, i) => i !== index);
            setLineItems(newLineItems);
        }
    };

    const checkBudget = async () => {
        try {
            setLoading(true);
            setBudgetError('');

            const response = await api.post('/budget/check', {
                allocationType,
                allocationCode: formik.values.allocationCode,
                lines: lineItems.map(line => ({
                    accountCode: line.accountCode,
                    amount: line.lineTotal
                }))
            });

            setBudgetStatus(response.data);

            const hasExceeded = response.data.some((b: any) => b.isExceeded);
            if (hasExceeded) {
                setBudgetError('Budget exceeded for one or more accounts!');
                return false;
            }

            return true;
        } catch (error: any) {
            setBudgetError(error.response?.data?.message || 'Error checking budget');
            return false;
        } finally {
            setLoading(false);
        }
    };

    const handleSubmit = async () => {
        try {
            // Validate lines
            if (lineItems.length === 0 || !lineItems[0].itemCode) {
                alert('Please add at least one line item');
                return;
            }

            // Check budget
            const budgetOk = await checkBudget();
            if (!budgetOk) {
                return;
            }

            setLoading(true);

            const prData = {
                requisitionType,
                allocationType,
                allocationCode: formik.values.allocationCode,
                requiredDate: formik.values.requiredDate,
                remarks: formik.values.remarks,
                lines: lineItems
            };

            const response = await api.post('/pr/create', prData);
            
            alert(`PR created successfully: ${response.data.prNumber}`);
            // Redirect or reset form
            
        } catch (error: any) {
            alert(error.response?.data?.message || 'Error creating PR');
        } finally {
            setLoading(false);
        }
    };

    const totalAmount = lineItems.reduce((sum, line) => sum + line.lineTotal, 0);

    return (
        <Box sx={{ p: 3 }}>
            <Typography variant="h4" gutterBottom>
                Create Purchase Requisition
            </Typography>

            <Paper sx={{ p: 3, mb: 3 }}>
                <Grid container spacing={3}>
                    <Grid item xs={12} md={6}>
                        <FormControl fullWidth>
                            <Typography variant="subtitle1" gutterBottom>
                                Requisition Type
                            </Typography>
                            <RadioGroup
                                value={requisitionType}
                                onChange={(e) => setRequisitionType(e.target.value)}
                                row
                            >
                                <FormControlLabel 
                                    value="Inventory" 
                                    control={<Radio />} 
                                    label="Inventory" 
                                />
                                <FormControlLabel 
                                    value="Service" 
                                    control={<Radio />} 
                                    label="Service" 
                                />
                                <FormControlLabel 
                                    value="FixedAsset" 
                                    control={<Radio />} 
                                    label="Fixed Asset" 
                                />
                            </RadioGroup>
                        </FormControl>
                    </Grid>

                    <Grid item xs={12} md={6}>
                        <FormControl fullWidth>
                            <Typography variant="subtitle1" gutterBottom>
                                Allocation Type
                            </Typography>
                            <RadioGroup
                                value={allocationType}
                                onChange={(e) => setAllocationType(e.target.value)}
                                row
                            >
                                <FormControlLabel 
                                    value="Project" 
                                    control={<Radio />} 
                                    label="Project" 
                                />
                                <FormControlLabel 
                                    value="CostCenter" 
                                    control={<Radio />} 
                                    label="Cost Center" 
                                />
                            </RadioGroup>
                        </FormControl>
                    </Grid>

                    <Grid item xs={12} md={6}>
                        <FormControl fullWidth>
                            <InputLabel>
                                {allocationType === 'Project' ? 'Project' : 'Cost Center'}
                            </InputLabel>
                            <Select
                                name="allocationCode"
                                value={formik.values.allocationCode}
                                onChange={formik.handleChange}
                                error={formik.touched.allocationCode && Boolean(formik.errors.allocationCode)}
                            >
                                {(allocationType === 'Project' ? projects : costCenters).map(item => (
                                    <MenuItem key={item.Code} value={item.Code}>
                                        {item.Code} - {item.Name}
                                    </MenuItem>
                                ))}
                            </Select>
                        </FormControl>
                    </Grid>

                    <Grid item xs={12} md={6}>
                        <DatePicker
                            label="Required Date"
                            value={formik.values.requiredDate}
                            onChange={(date) => formik.setFieldValue('requiredDate', date)}
                            slotProps={{
                                textField: {
                                    fullWidth: true,
                                    error: formik.touched.requiredDate && Boolean(formik.errors.requiredDate)
                                }
                            }}
                        />
                    </Grid>

                    <Grid item xs={12}>
                        <TextField
                            fullWidth
                            multiline
                            rows={3}
                            label="Remarks"
                            name="remarks"
                            value={formik.values.remarks}
                            onChange={formik.handleChange}
                        />
                    </Grid>
                </Grid>
            </Paper>

            <Paper sx={{ p: 3, mb: 3 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
                    <Typography variant="h6">Line Items</Typography>
                    <Button
                        variant="contained"
                        startIcon={<AddIcon />}
                        onClick={addLine}
                    >
                        Add Line
                    </Button>
                </Box>

                <Table>
                    <TableHead>
                        <TableRow>
                            <TableCell>Item</TableCell>
                            <TableCell>Description</TableCell>
                            <TableCell width={100}>Qty</TableCell>
                            <TableCell width={80}>UoM</TableCell>
                            <TableCell width={120}>Price</TableCell>
                            <TableCell width={120}>Total</TableCell>
                            <TableCell width={150}>Account</TableCell>
                            <TableCell width={50}></TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {lineItems.map((line, index) => (
                            <TableRow key={index}>
                                <TableCell>
                                    <FormControl fullWidth size="small">
                                        <Select
                                            value={line.itemCode}
                                            onChange={(e) => handleItemSelect(index, e.target.value as string)}
                                        >
                                            {items.map(item => (
                                                <MenuItem key={item.ItemCode} value={item.ItemCode}>
                                                    {item.ItemCode} - {item.ItemName}
                                                </MenuItem>
                                            ))}
                                        </Select>
                                    </FormControl>
                                </TableCell>
                                <TableCell>
                                    <TextField
                                        fullWidth
                                        size="small"
                                        value={line.description}
                                        onChange={(e) => handleLineChange(index, 'description', e.target.value)}
                                    />
                                </TableCell>
                                <TableCell>
                                    <TextField
                                        size="small"
                                        type="number"
                                        value={line.quantity}
                                        onChange={(e) => handleLineChange(index, 'quantity', parseFloat(e.target.value))}
                                    />
                                </TableCell>
                                <TableCell>{line.uom}</TableCell>
                                <TableCell>
                                    <TextField
                                        size="small"
                                        type="number"
                                        value={line.unitPrice}
                                        onChange={(e) => handleLineChange(index, 'unitPrice', parseFloat(e.target.value))}
                                    />
                                </TableCell>
                                <TableCell>{line.lineTotal.toFixed(2)}</TableCell>
                                <TableCell>
                                    <FormControl fullWidth size="small">
                                        <Select
                                            value={line.accountCode}
                                            onChange={(e) => handleLineChange(index, 'accountCode', e.target.value)}
                                        >
                                            {accounts.map(acc => (
                                                <MenuItem key={acc.Code} value={acc.Code}>
                                                    {acc.Code} - {acc.Name}
                                                </MenuItem>
                                            ))}
                                        </Select>
                                    </FormControl>
                                </TableCell>
                                <TableCell>
                                    <IconButton
                                        size="small"
                                        color="error"
                                        onClick={() => deleteLine(index)}
                                        disabled={lineItems.length === 1}
                                    >
                                        <DeleteIcon />
                                    </IconButton>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>

                <Box sx={{ mt: 2, textAlign: 'right' }}>
                    <Typography variant="h6">
                        Total: SAR {totalAmount.toFixed(2)}
                    </Typography>
                </Box>
            </Paper>

            {budgetStatus.length > 0 && (
                <Paper sx={{ p: 3, mb: 3 }}>
                    <Typography variant="h6" gutterBottom>
                        Budget Status
                    </Typography>
                    <Table size="small">
                        <TableHead>
                            <TableRow>
                                <TableCell>Account</TableCell>
                                <TableCell align="right">Available</TableCell>
                                <TableCell align="right">Consumed</TableCell>
                                <TableCell align="right">Pending</TableCell>
                                <TableCell align="right">Requested</TableCell>
                                <TableCell align="right">Balance</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {budgetStatus.map((budget, index) => (
                                <TableRow 
                                    key={index}
                                    sx={{ 
                                        backgroundColor: budget.isExceeded ? '#ffebee' : 'inherit'
                                    }}
                                >
                                    <TableCell>{budget.accountCode}</TableCell>
                                    <TableCell align="right">{budget.available.toFixed(2)}</TableCell>
                                    <TableCell align="right">{budget.consumed.toFixed(2)}</TableCell>
                                    <TableCell align="right">{budget.pending.toFixed(2)}</TableCell>
                                    <TableCell align="right">{budget.requested.toFixed(2)}</TableCell>
                                    <TableCell 
                                        align="right"
                                        sx={{ 
                                            color: budget.isExceeded ? 'error.main' : 'success.main',
                                            fontWeight: 'bold'
                                        }}
                                    >
                                        {budget.balance.toFixed(2)}
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </Paper>
            )}

            {budgetError && (
                <Alert severity="error" sx={{ mb: 3 }}>
                    {budgetError}
                </Alert>
            )}

            <Box sx={{ display: 'flex', gap: 2, justifyContent: 'flex-end' }}>
                <Button variant="outlined" size="large">
                    Save as Draft
                </Button>
                <Button
                    variant="contained"
                    size="large"
                    onClick={formik.submitForm}
                    disabled={loading}
                    startIcon={loading && <CircularProgress size={20} />}
                >
                    Submit for Approval
                </Button>
            </Box>
        </Box>
    );
};

export default PRForm;
```

---

## Environment Variables Template

**.env**
```
# Server Configuration
PORT=3000
NODE_ENV=development
APP_BASE_URL=http://localhost:3000

# Database Configuration
DB_HOST=localhost
DB_PORT=5432
DB_NAME=purchase_requisition
DB_USER=postgres
DB_PASSWORD=your_password

# SAP B1 Configuration
SAP_B1_BASE_URL=https://your-sap-server:50000/b1s/v1
SAP_B1_COMPANY_DB=SBODEMOUS
SAP_B1_USERNAME=manager
SAP_B1_PASSWORD=your_sap_password

# Email Configuration
EMAIL_HOST=smtp.office365.com
EMAIL_PORT=587
EMAIL_SECURE=false
EMAIL_USER=notifications@company.com
EMAIL_PASSWORD=your_email_password
EMAIL_FROM_NAME=Purchase Requisition System

# JWT Configuration
JWT_SECRET=your_jwt_secret_key_here
JWT_EXPIRY=24h

# File Upload Configuration
MAX_FILE_SIZE=10485760
UPLOAD_PATH=./uploads

# Cache Configuration
CACHE_TTL=1800

# Logging
LOG_LEVEL=info
LOG_FILE=./logs/app.log
```

---

## Additional Implementation Notes

### 1. Database Indexes for Performance
```sql
-- Indexes for better query performance
CREATE INDEX idx_pr_status ON PurchaseRequisitions(Status);
CREATE INDEX idx_pr_allocation ON PurchaseRequisitions(AllocationType, AllocationCode);
CREATE INDEX idx_pr_requested_by ON PurchaseRequisitions(RequestedByUserID);
CREATE INDEX idx_pr_date ON PurchaseRequisitions(PRDate);
CREATE INDEX idx_pr_current_approver ON PurchaseRequisitions(CurrentApproverUserID, Status);

CREATE INDEX idx_pr_lines_account ON PurchaseRequisitionLines(AccountCode);
CREATE INDEX idx_pr_lines_item ON PurchaseRequisitionLines(ItemCode);

CREATE INDEX idx_budget_lookup ON BudgetMaster(FiscalYear, AllocationType, AllocationCode, AccountCode);

CREATE INDEX idx_approval_pr ON PRApprovalHistory(PRID, StepNumber);
CREATE INDEX idx_approval_user ON PRApprovalHistory(ApproverUserID, ActionDate);

CREATE INDEX idx_token_lookup ON ApprovalTokens(Token, IsUsed);
```

### 2. API Rate Limiting
```typescript
import rateLimit from 'express-rate-limit';

const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // Limit each IP to 100 requests per windowMs
    message: 'Too many requests from this IP, please try again later.'
});

app.use('/api/', limiter);
```

### 3. Error Handling Middleware
```typescript
export const errorHandler = (err: any, req: Request, res: Response, next: NextFunction) => {
    console.error(err.stack);

    if (err.name === 'ValidationError') {
        return res.status(400).json({
            success: false,
            message: 'Validation Error',
            errors: err.errors
        });
    }

    if (err.name === 'UnauthorizedError') {
        return res.status(401).json({
            success: false,
            message: 'Unauthorized access'
        });
    }

    res.status(err.statusCode || 500).json({
        success: false,
        message: err.message || 'Internal Server Error'
    });
};
```

---

This supplementary document provides concrete code examples and technical implementation details to accelerate the development process. Use these as starting points and adapt them to your specific requirements.
