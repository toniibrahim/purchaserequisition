export interface ApprovalHistory {
    approvalid: number;
    prid: number;
    stepnumber: number;
    approveruserid: number;
    approverrole: string;
    action: ApprovalAction;
    actiondate: Date;
    comments?: string;
    ipaddress?: string;
}

export interface ApprovalHistoryWithUser extends ApprovalHistory {
    approvername: string;
    approveremail: string;
}

export interface ApprovalWorkflow {
    workflowid: number;
    requisitiontype: string;
    allocationtype: string;
    stepnumber: number;
    approverrole: string;
    approvertype: string;
    ismandatory: boolean;
}

export interface ApprovalToken {
    tokenid: number;
    token: string;
    prid: number;
    approveruserid: number;
    stepnumber: number;
    expirydate: Date;
    isused: boolean;
    useddate?: Date;
    createddate: Date;
}

export interface ApprovalActionInput {
    prid: number;
    action: ApprovalAction;
    comments?: string;
    ipaddress?: string;
}

export interface ApprovalTokenVerification {
    valid: boolean;
    prid?: number;
    approveruserid?: number;
    stepnumber?: number;
    error?: string;
}

export type ApprovalAction = 'Approved' | 'Rejected' | 'Returned';

export interface RoleAssignment {
    assignmentid: number;
    userid: number;
    roletype: string;
    referencetype: string;
    referencecode: string;
    isactive: boolean;
    effectivedate?: Date;
    expirydate?: Date;
}

export interface RoleAssignmentCreateInput {
    userid: number;
    roletype: string;
    referencetype: string;
    referencecode: string;
    effectivedate?: Date;
    expirydate?: Date;
}

export interface ApprovalStep {
    stepNumber: number;
    approverRole: string;
    approverUserId?: number;
    approverName?: string;
    approverEmail?: string;
    status: 'Pending' | 'Approved' | 'Rejected' | 'Skipped';
    actionDate?: Date;
    comments?: string;
}

export interface WorkflowStatus {
    prid: number;
    currentStep: number;
    totalSteps: number;
    steps: ApprovalStep[];
    canCancel: boolean;
    canEdit: boolean;
}
