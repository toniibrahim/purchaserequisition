import pool from '../config/database';
import sapb1Service from './sapb1.service';
import { BudgetCheck, BudgetCheckRequest, Budget, BudgetCreateInput } from '../models/budget.model';

class BudgetService {
    async checkBudget(request: BudgetCheckRequest): Promise<BudgetCheck[]> {
        const results: BudgetCheck[] = [];

        // Get fiscal year
        const fiscalYear = new Date().getFullYear();

        for (const line of request.lines) {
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

            const budgetResult = await pool.query(budgetQuery, [
                fiscalYear,
                request.allocationType,
                request.allocationCode,
                line.accountCode
            ]);

            if (budgetResult.rows.length === 0) {
                throw new Error(
                    `No budget defined for ${request.allocationType} ${request.allocationCode}, Account ${line.accountCode}`
                );
            }

            const availableBudget = parseFloat(budgetResult.rows[0].budgetamount);

            // Step 2: Calculate Consumed Budget from SAP B1
            const consumedFromSAP = await this.getConsumedFromSAP(
                request.allocationType,
                request.allocationCode,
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
                  AND PR.Status IN ('Pending', 'Approved', 'PartiallyApproved',
                                   'PendingPMApproval', 'PendingCCMApproval',
                                   'PendingOMApproval', 'PendingFMApproval',
                                   'PendingGMApproval')
                  AND ($4::INT IS NULL OR PR.PRID != $4)
            `;

            const pendingResult = await pool.query(pendingQuery, [
                request.allocationType,
                request.allocationCode,
                line.accountCode,
                request.currentPRID || null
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

            // Get open Purchase Orders
            const poData = await sapb1Service.getPurchaseOrdersByProject(allocationCode, 'O');

            if (poData && poData.length > 0) {
                for (const po of poData) {
                    for (const line of po.DocumentLines || []) {
                        if (line.AccountCode === accountCode) {
                            const openQty = line.Quantity - (line.DeliveredQuantity || 0);
                            totalConsumed += openQty * line.UnitPrice;
                        }
                    }
                }
            }

            // Get open AP Invoices
            const invoiceData = await sapb1Service.getPurchaseInvoicesByProject(allocationCode, 'O');

            if (invoiceData && invoiceData.length > 0) {
                for (const invoice of invoiceData) {
                    for (const line of invoice.DocumentLines || []) {
                        if (line.AccountCode === accountCode) {
                            totalConsumed += line.LineTotal || 0;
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

    async createBudget(budgetData: BudgetCreateInput): Promise<Budget> {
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

        const result = await pool.query(query, [
            budgetData.fiscalyear,
            budgetData.allocationtype,
            budgetData.allocationcode,
            budgetData.accountcode,
            budgetData.budgetamount,
            budgetData.startdate,
            budgetData.enddate,
            budgetData.createdby
        ]);

        return result.rows[0];
    }

    async getBudgetById(budgetId: number): Promise<Budget | null> {
        const query = 'SELECT * FROM BudgetMaster WHERE BudgetID = $1';
        const result = await pool.query(query, [budgetId]);
        return result.rows[0] || null;
    }

    async getBudgetsByAllocation(
        allocationType: string,
        allocationCode: string,
        fiscalYear?: number
    ): Promise<Budget[]> {
        const year = fiscalYear || new Date().getFullYear();
        const query = `
            SELECT * FROM BudgetMaster
            WHERE AllocationType = $1
              AND AllocationCode = $2
              AND FiscalYear = $3
              AND Active = TRUE
            ORDER BY AccountCode
        `;

        const result = await pool.query(query, [allocationType, allocationCode, year]);
        return result.rows;
    }

    async getBudgetUtilization(
        allocationType?: string,
        allocationCode?: string,
        fiscalYear?: number
    ): Promise<any[]> {
        const year = fiscalYear || new Date().getFullYear();

        let query = `
            SELECT * FROM vw_budget_utilization
            WHERE FiscalYear = $1
        `;

        const params: any[] = [year];

        if (allocationType) {
            query += ` AND AllocationType = $${params.length + 1}`;
            params.push(allocationType);
        }

        if (allocationCode) {
            query += ` AND AllocationCode = $${params.length + 1}`;
            params.push(allocationCode);
        }

        query += ' ORDER BY UtilizationPercentage DESC';

        const result = await pool.query(query, params);
        return result.rows;
    }

    async updateBudget(budgetId: number, updates: Partial<BudgetCreateInput>): Promise<Budget> {
        const updateFields: string[] = [];
        const values: any[] = [];
        let paramIndex = 1;

        if (updates.budgetamount !== undefined) {
            updateFields.push(`BudgetAmount = $${paramIndex++}`);
            values.push(updates.budgetamount);
        }

        if (updates.startdate !== undefined) {
            updateFields.push(`StartDate = $${paramIndex++}`);
            values.push(updates.startdate);
        }

        if (updates.enddate !== undefined) {
            updateFields.push(`EndDate = $${paramIndex++}`);
            values.push(updates.enddate);
        }

        updateFields.push(`LastModifiedDate = CURRENT_TIMESTAMP`);

        values.push(budgetId);

        const query = `
            UPDATE BudgetMaster
            SET ${updateFields.join(', ')}
            WHERE BudgetID = $${paramIndex}
            RETURNING *
        `;

        const result = await pool.query(query, values);
        return result.rows[0];
    }

    async deactivateBudget(budgetId: number): Promise<void> {
        const query = `
            UPDATE BudgetMaster
            SET Active = FALSE, LastModifiedDate = CURRENT_TIMESTAMP
            WHERE BudgetID = $1
        `;

        await pool.query(query, [budgetId]);
    }

    async logBudgetTransaction(
        fiscalYear: number,
        allocationType: string,
        allocationCode: string,
        accountCode: string,
        transactionType: string,
        documentNumber: string,
        amount: number,
        status: string
    ): Promise<void> {
        const query = `
            INSERT INTO BudgetTransactionLog (
                FiscalYear, AllocationType, AllocationCode, AccountCode,
                TransactionType, DocumentNumber, TransactionDate, Amount, Status
            ) VALUES ($1, $2, $3, $4, $5, $6, CURRENT_DATE, $7, $8)
        `;

        await pool.query(query, [
            fiscalYear,
            allocationType,
            allocationCode,
            accountCode,
            transactionType,
            documentNumber,
            amount,
            status
        ]);
    }
}

export default new BudgetService();
