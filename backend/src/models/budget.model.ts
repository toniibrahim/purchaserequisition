export interface Budget {
    budgetid: number;
    fiscalyear: number;
    allocationtype: string;
    allocationcode: string;
    accountcode: string;
    budgetamount: number;
    startdate: Date;
    enddate: Date;
    active: boolean;
    createddate: Date;
    createdby?: string;
    lastmodifieddate?: Date;
}

export interface BudgetCreateInput {
    fiscalyear: number;
    allocationtype: string;
    allocationcode: string;
    accountcode: string;
    budgetamount: number;
    startdate: Date;
    enddate: Date;
    createdby?: string;
}

export interface BudgetUpdateInput {
    budgetamount?: number;
    startdate?: Date;
    enddate?: Date;
    active?: boolean;
}

export interface BudgetCheck {
    accountcode: string;
    available: number;
    consumed: number;
    pending: number;
    requested: number;
    balance: number;
    isExceeded: boolean;
}

export interface BudgetCheckRequest {
    allocationType: string;
    allocationCode: string;
    lines: Array<{
        accountCode: string;
        amount: number;
    }>;
    currentPRID?: number;
}

export interface BudgetUtilization {
    budgetid: number;
    fiscalyear: number;
    allocationtype: string;
    allocationcode: string;
    accountcode: string;
    budgetamount: number;
    pendingamount: number;
    availableamount: number;
    utilizationpercentage: number;
}

export interface BudgetTransactionLog {
    logid: number;
    fiscalyear: number;
    allocationtype: string;
    allocationcode: string;
    accountcode: string;
    transactiontype: string;
    documentnumber: string;
    transactiondate: Date;
    amount: number;
    status: string;
    createddate: Date;
}
