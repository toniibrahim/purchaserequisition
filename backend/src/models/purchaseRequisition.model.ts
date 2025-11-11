export interface PurchaseRequisition {
    prid: number;
    prnumber: string;
    prdate: Date;
    requestedbyuserid: number;
    requireddate: Date;
    requisitiontype: RequisitionType;
    allocationtype: AllocationType;
    allocationcode: string;
    allocationname?: string;
    totalamount: number;
    currency: string;
    status: PRStatus;
    currentstep: number;
    currentapproveruserid?: number;
    remarks?: string;
    rejectionreason?: string;
    isbudgetoverridden: boolean;
    budgetoverrideby?: number;
    budgetoverridereason?: string;
    convertedtopo: boolean;
    sappodocentry?: number;
    createddate: Date;
    lastmodifieddate?: Date;
    lastmodifiedby?: number;
}

export interface PurchaseRequisitionLine {
    lineid: number;
    prid: number;
    linenum: number;
    itemcode?: string;
    itemdescription: string;
    quantity: number;
    uomcode?: string;
    unitprice: number;
    linetotal: number;
    accountcode: string;
    lineremarks?: string;
    convertedqty: number;
}

export interface PRAttachment {
    attachmentid: number;
    prid: number;
    filename: string;
    filesize: number;
    filepath: string;
    filetype?: string;
    uploadeddate: Date;
    uploadedby?: number;
}

export interface PRCreateInput {
    requireddate: Date;
    requisitiontype: RequisitionType;
    allocationtype: AllocationType;
    allocationcode: string;
    remarks?: string;
    lines: PRLineInput[];
    attachments?: File[];
}

export interface PRLineInput {
    itemcode?: string;
    itemdescription: string;
    quantity: number;
    uomcode?: string;
    unitprice: number;
    accountcode: string;
    lineremarks?: string;
}

export interface PRUpdateInput {
    requireddate?: Date;
    remarks?: string;
    lines?: PRLineInput[];
}

export type RequisitionType = 'Inventory' | 'Service' | 'FixedAsset';

export type AllocationType = 'Project' | 'CostCenter';

export type PRStatus =
    | 'Draft'
    | 'Pending'
    | 'PendingPMApproval'
    | 'PendingCCMApproval'
    | 'PendingOMApproval'
    | 'PendingFMApproval'
    | 'PendingGMApproval'
    | 'Approved'
    | 'PartiallyApproved'
    | 'Rejected'
    | 'Cancelled'
    | 'ConvertedToPO';

export interface PRWithDetails extends PurchaseRequisition {
    lines: PurchaseRequisitionLine[];
    attachments: PRAttachment[];
    requestedByName?: string;
    requestedByEmail?: string;
    currentApproverName?: string;
    currentApproverEmail?: string;
}

export interface PRListItem {
    prid: number;
    prnumber: string;
    prdate: Date;
    requireddate: Date;
    requisitiontype: RequisitionType;
    allocationtype: AllocationType;
    allocationcode: string;
    allocationname?: string;
    totalamount: number;
    currency: string;
    status: PRStatus;
    requestedbyname: string;
    currentapprovername?: string;
    dayspending?: number;
}
