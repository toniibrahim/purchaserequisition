-- Purchase Requisition System Database Schema
-- PostgreSQL

-- Drop existing tables if they exist (for clean setup)
DROP TABLE IF EXISTS BudgetTransactionLog CASCADE;
DROP TABLE IF EXISTS ApprovalTokens CASCADE;
DROP TABLE IF EXISTS PRApprovalHistory CASCADE;
DROP TABLE IF EXISTS PRAttachments CASCADE;
DROP TABLE IF EXISTS PurchaseRequisitionLines CASCADE;
DROP TABLE IF EXISTS PurchaseRequisitions CASCADE;
DROP TABLE IF EXISTS BudgetMaster CASCADE;
DROP TABLE IF EXISTS RoleAssignments CASCADE;
DROP TABLE IF EXISTS ApprovalWorkflows CASCADE;
DROP TABLE IF EXISTS SystemConfiguration CASCADE;
DROP TABLE IF EXISTS Users CASCADE;

-- Users Table
CREATE TABLE Users (
    UserID SERIAL PRIMARY KEY,
    Username VARCHAR(100) UNIQUE NOT NULL,
    Email VARCHAR(255) UNIQUE NOT NULL,
    FullName VARCHAR(255) NOT NULL,
    Department VARCHAR(100),
    Role VARCHAR(50), -- 'Initiator', 'ProjectManager', 'CostCenterManager', etc.
    IsActive BOOLEAN DEFAULT TRUE,
    SAPUserCode VARCHAR(50), -- Link to SAP B1 user
    CreatedDate TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PasswordHash VARCHAR(255) NOT NULL
);

-- Purchase Requisitions Table
CREATE TABLE PurchaseRequisitions (
    PRID SERIAL PRIMARY KEY,
    PRNumber VARCHAR(50) UNIQUE NOT NULL,
    PRDate DATE NOT NULL,
    RequestedByUserID INT NOT NULL,
    RequiredDate DATE NOT NULL,
    RequisitionType VARCHAR(50) NOT NULL, -- 'Inventory', 'Service', 'FixedAsset'
    AllocationType VARCHAR(50) NOT NULL, -- 'Project', 'CostCenter'
    AllocationCode VARCHAR(50) NOT NULL,
    AllocationName VARCHAR(255),
    TotalAmount DECIMAL(18,2) DEFAULT 0,
    Currency VARCHAR(10) DEFAULT 'SAR',
    Status VARCHAR(50) DEFAULT 'Draft',
    CurrentStep INT DEFAULT 0,
    CurrentApproverUserID INT,
    Remarks TEXT,
    RejectionReason TEXT,
    IsBudgetOverridden BOOLEAN DEFAULT FALSE,
    BudgetOverrideBy INT,
    BudgetOverrideReason TEXT,
    ConvertedToPO BOOLEAN DEFAULT FALSE,
    SAPPODocEntry INT,
    CreatedDate TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    LastModifiedDate TIMESTAMP,
    LastModifiedBy INT,
    FOREIGN KEY (RequestedByUserID) REFERENCES Users(UserID)
);

-- PR Line Items Table
CREATE TABLE PurchaseRequisitionLines (
    LineID SERIAL PRIMARY KEY,
    PRID INT NOT NULL,
    LineNum INT NOT NULL,
    ItemCode VARCHAR(100),
    ItemDescription TEXT NOT NULL,
    Quantity DECIMAL(18,4) NOT NULL,
    UoMCode VARCHAR(20),
    UnitPrice DECIMAL(18,4) NOT NULL,
    LineTotal DECIMAL(18,2) NOT NULL,
    AccountCode VARCHAR(50) NOT NULL,
    LineRemarks TEXT,
    ConvertedQty DECIMAL(18,4) DEFAULT 0,
    FOREIGN KEY (PRID) REFERENCES PurchaseRequisitions(PRID) ON DELETE CASCADE
);

-- Attachments Table
CREATE TABLE PRAttachments (
    AttachmentID SERIAL PRIMARY KEY,
    PRID INT NOT NULL,
    FileName VARCHAR(255) NOT NULL,
    FileSize INT,
    FilePath TEXT NOT NULL,
    FileType VARCHAR(50),
    UploadedDate TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UploadedBy INT,
    FOREIGN KEY (PRID) REFERENCES PurchaseRequisitions(PRID) ON DELETE CASCADE
);

-- Approval History Table
CREATE TABLE PRApprovalHistory (
    ApprovalID SERIAL PRIMARY KEY,
    PRID INT NOT NULL,
    StepNumber INT NOT NULL,
    ApproverUserID INT NOT NULL,
    ApproverRole VARCHAR(100),
    Action VARCHAR(50), -- 'Approved', 'Rejected', 'Returned'
    ActionDate TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    Comments TEXT,
    IPAddress VARCHAR(50),
    FOREIGN KEY (PRID) REFERENCES PurchaseRequisitions(PRID)
);

-- Approval Tokens Table
CREATE TABLE ApprovalTokens (
    TokenID SERIAL PRIMARY KEY,
    Token VARCHAR(500) UNIQUE NOT NULL,
    PRID INT NOT NULL,
    ApproverUserID INT NOT NULL,
    StepNumber INT NOT NULL,
    ExpiryDate TIMESTAMP NOT NULL,
    IsUsed BOOLEAN DEFAULT FALSE,
    UsedDate TIMESTAMP,
    CreatedDate TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (PRID) REFERENCES PurchaseRequisitions(PRID)
);

-- Budget Master Table
CREATE TABLE BudgetMaster (
    BudgetID SERIAL PRIMARY KEY,
    FiscalYear INT NOT NULL,
    AllocationType VARCHAR(20) NOT NULL, -- 'Project' or 'CostCenter'
    AllocationCode VARCHAR(50) NOT NULL, -- Project Code or Cost Center Code
    AccountCode VARCHAR(50) NOT NULL,
    BudgetAmount DECIMAL(18,2) NOT NULL,
    StartDate DATE NOT NULL,
    EndDate DATE NOT NULL,
    Active BOOLEAN DEFAULT TRUE,
    CreatedDate TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CreatedBy VARCHAR(100),
    LastModifiedDate TIMESTAMP,
    UNIQUE (FiscalYear, AllocationType, AllocationCode, AccountCode)
);

-- Budget Transaction Log
CREATE TABLE BudgetTransactionLog (
    LogID SERIAL PRIMARY KEY,
    FiscalYear INT NOT NULL,
    AllocationType VARCHAR(20) NOT NULL,
    AllocationCode VARCHAR(50) NOT NULL,
    AccountCode VARCHAR(50) NOT NULL,
    TransactionType VARCHAR(50), -- 'PR', 'PO', 'GRPO', 'Invoice'
    DocumentNumber VARCHAR(50),
    TransactionDate DATE,
    Amount DECIMAL(18,2),
    Status VARCHAR(50), -- 'Pending', 'Committed', 'Consumed'
    CreatedDate TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Approval Workflows Table
CREATE TABLE ApprovalWorkflows (
    WorkflowID SERIAL PRIMARY KEY,
    RequisitionType VARCHAR(50), -- 'Inventory', 'Service', 'FixedAsset'
    AllocationType VARCHAR(50), -- 'Project', 'CostCenter'
    StepNumber INT,
    ApproverRole VARCHAR(100), -- Role name
    ApproverType VARCHAR(50), -- 'Fixed' or 'Dynamic'
    IsMandatory BOOLEAN DEFAULT TRUE
);

-- System Configuration Table
CREATE TABLE SystemConfiguration (
    ConfigKey VARCHAR(100) PRIMARY KEY,
    ConfigValue TEXT,
    Description TEXT,
    LastModifiedDate TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Role Assignments Table
CREATE TABLE RoleAssignments (
    AssignmentID SERIAL PRIMARY KEY,
    UserID INT NOT NULL,
    RoleType VARCHAR(100), -- 'ProjectManager', 'CostCenterManager', etc.
    ReferenceType VARCHAR(50), -- 'Project', 'CostCenter', 'Global'
    ReferenceCode VARCHAR(50), -- Project code or Cost Center code
    IsActive BOOLEAN DEFAULT TRUE,
    EffectiveDate DATE,
    ExpiryDate DATE,
    FOREIGN KEY (UserID) REFERENCES Users(UserID)
);

-- Create Indexes for Better Performance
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

-- Insert Default Approval Workflows
INSERT INTO ApprovalWorkflows (RequisitionType, AllocationType, StepNumber, ApproverRole, ApproverType, IsMandatory) VALUES
-- Inventory/Service - Project
('Inventory', 'Project', 1, 'ProjectManager', 'Dynamic', TRUE),
('Inventory', 'Project', 2, 'OperationsManager', 'Fixed', TRUE),
('Service', 'Project', 1, 'ProjectManager', 'Dynamic', TRUE),
('Service', 'Project', 2, 'OperationsManager', 'Fixed', TRUE),

-- Inventory/Service - Cost Center
('Inventory', 'CostCenter', 1, 'CostCenterManager', 'Dynamic', TRUE),
('Service', 'CostCenter', 1, 'CostCenterManager', 'Dynamic', TRUE),

-- Fixed Asset - Project
('FixedAsset', 'Project', 1, 'ProjectManager', 'Dynamic', TRUE),
('FixedAsset', 'Project', 2, 'OperationsManager', 'Fixed', TRUE),
('FixedAsset', 'Project', 3, 'FinanceManager', 'Fixed', TRUE),
('FixedAsset', 'Project', 4, 'GeneralManager', 'Fixed', TRUE),

-- Fixed Asset - Cost Center
('FixedAsset', 'CostCenter', 1, 'CostCenterManager', 'Dynamic', TRUE),
('FixedAsset', 'CostCenter', 2, 'FinanceManager', 'Fixed', TRUE),
('FixedAsset', 'CostCenter', 3, 'GeneralManager', 'Fixed', TRUE);

-- Insert Default System Configuration
INSERT INTO SystemConfiguration (ConfigKey, ConfigValue, Description) VALUES
('DEFAULT_CURRENCY', 'SAR', 'Default currency for the system'),
('FISCAL_YEAR', '2025', 'Current fiscal year'),
('MAX_FILE_SIZE', '10485760', 'Maximum file upload size in bytes (10MB)'),
('SESSION_TIMEOUT', '30', 'Session timeout in minutes'),
('PR_NUMBER_FORMAT', 'PR-YYYY-MM-####', 'Format for PR number generation'),
('EMAIL_ENABLED', 'true', 'Enable/disable email notifications'),
('BUDGET_CHECK_ENABLED', 'true', 'Enable/disable budget checking'),
('OPERATIONS_MANAGER_EMAIL', 'operations@company.com', 'Operations Manager email'),
('FINANCE_MANAGER_EMAIL', 'finance@company.com', 'Finance Manager email'),
('GENERAL_MANAGER_EMAIL', 'gm@company.com', 'General Manager email'),
('COMPANY_NAME', 'Your Company Name', 'Company name for email templates');

-- Insert Sample Admin User (password: Admin@123 - hashed with bcrypt)
-- Note: In production, this should be changed immediately
INSERT INTO Users (Username, Email, FullName, Department, Role, IsActive, PasswordHash) VALUES
('admin', 'admin@company.com', 'System Administrator', 'IT', 'Admin', TRUE, '$2a$10$rVwqJJcQ.xJYjYs5KYVpv.XlZBLjUMaZbKU7zOEIpBBN6VDRuPv2C');

-- Create a view for pending approvals
CREATE OR REPLACE VIEW vw_pending_approvals AS
SELECT
    pr.PRID,
    pr.PRNumber,
    pr.PRDate,
    pr.RequiredDate,
    pr.RequisitionType,
    pr.AllocationType,
    pr.AllocationCode,
    pr.AllocationName,
    pr.TotalAmount,
    pr.Currency,
    pr.Status,
    pr.CurrentStep,
    pr.CurrentApproverUserID,
    u_req.FullName as RequestedBy,
    u_req.Email as RequestedByEmail,
    u_apr.FullName as CurrentApproverName,
    u_apr.Email as CurrentApproverEmail,
    EXTRACT(DAY FROM (CURRENT_TIMESTAMP - pr.LastModifiedDate)) as DaysPending
FROM PurchaseRequisitions pr
LEFT JOIN Users u_req ON pr.RequestedByUserID = u_req.UserID
LEFT JOIN Users u_apr ON pr.CurrentApproverUserID = u_apr.UserID
WHERE pr.Status LIKE '%Pending%'
ORDER BY pr.PRDate DESC;

-- Create a view for budget utilization
CREATE OR REPLACE VIEW vw_budget_utilization AS
SELECT
    bm.BudgetID,
    bm.FiscalYear,
    bm.AllocationType,
    bm.AllocationCode,
    bm.AccountCode,
    bm.BudgetAmount,
    bm.StartDate,
    bm.EndDate,
    COALESCE(SUM(prl.LineTotal), 0) as PendingAmount,
    bm.BudgetAmount - COALESCE(SUM(prl.LineTotal), 0) as AvailableAmount,
    CASE
        WHEN bm.BudgetAmount > 0 THEN
            ROUND((COALESCE(SUM(prl.LineTotal), 0) / bm.BudgetAmount * 100), 2)
        ELSE 0
    END as UtilizationPercentage
FROM BudgetMaster bm
LEFT JOIN PurchaseRequisitions pr ON
    bm.AllocationType = pr.AllocationType AND
    bm.AllocationCode = pr.AllocationCode AND
    pr.Status IN ('Pending', 'Approved', 'PartiallyApproved')
LEFT JOIN PurchaseRequisitionLines prl ON
    pr.PRID = prl.PRID AND
    bm.AccountCode = prl.AccountCode
WHERE bm.Active = TRUE
GROUP BY bm.BudgetID, bm.FiscalYear, bm.AllocationType, bm.AllocationCode,
         bm.AccountCode, bm.BudgetAmount, bm.StartDate, bm.EndDate;

-- Comments on tables
COMMENT ON TABLE Users IS 'User accounts and roles';
COMMENT ON TABLE PurchaseRequisitions IS 'Main purchase requisition records';
COMMENT ON TABLE PurchaseRequisitionLines IS 'Line items for each purchase requisition';
COMMENT ON TABLE PRAttachments IS 'File attachments for purchase requisitions';
COMMENT ON TABLE PRApprovalHistory IS 'Audit trail of all approval actions';
COMMENT ON TABLE ApprovalTokens IS 'Security tokens for email approval links';
COMMENT ON TABLE BudgetMaster IS 'Budget allocations by project/cost center and account';
COMMENT ON TABLE BudgetTransactionLog IS 'Log of all budget-related transactions';
COMMENT ON TABLE ApprovalWorkflows IS 'Configuration of approval workflows';
COMMENT ON TABLE SystemConfiguration IS 'System-wide configuration settings';
COMMENT ON TABLE RoleAssignments IS 'User role assignments for projects and cost centers';
