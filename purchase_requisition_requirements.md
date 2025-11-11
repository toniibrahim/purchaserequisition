# Purchase Requisition System with SAP B1 Integration - Claude Code Project Brief

## Project Overview
Create a comprehensive web-based Purchase Requisition application with multi-level approval workflows, SAP Business One integration, and budget control mechanisms. The system will handle Inventory, Service, and Fixed Asset requisitions with different approval paths based on whether the requisition is for a Project or Cost Center.

## Technology Stack Requirements
- **Backend:** Node.js with Express.js or Python with Flask/FastAPI
- **Frontend:** React with TypeScript or Vue.js
- **Database:** PostgreSQL or SQL Server
- **SAP B1 Integration:** SAP Business One Service Layer (REST API)
- **Email Service:** NodeMailer (Node.js) or SMTP library (Python)
- **Authentication:** JWT-based authentication with role-based access control
- **File Storage:** Local file system or cloud storage (AWS S3/Azure Blob) for attachments

## Core Functional Requirements

### 1. Master Data Integration with SAP B1

**Requirement:** Integrate with SAP Business One to retrieve the following master data in real-time:

- **Inventory Items:**
  - Endpoint: `/Items`
  - Fields needed: ItemCode, ItemName, ItemGroup, UnitPrice, UoMCode, Active status
  - Filter: Only active items

- **Service Items:**
  - Endpoint: `/Items` with filter for ItemType = 'itService'
  - Fields needed: ItemCode, ItemName, ServiceGroup, UnitPrice, UoMCode
  
- **Fixed Asset Categories:**
  - Endpoint: `/AssetManagementParams/AssetClasses` or custom table
  - Fields needed: AssetClass, Description, DepreciationMethod

- **Projects:**
  - Endpoint: `/Projects`
  - Fields needed: Code, Name, Active status, ProjectManager

- **Cost Centers:**
  - Endpoint: `/ProfitCenters` or `/Dimensions`
  - Fields needed: CenterCode, CenterName, Manager

**Implementation Notes:**
- Create a service layer wrapper for SAP B1 API calls
- Implement connection pooling and session management
- Handle SAP B1 authentication (ServiceLayer authentication)
- Cache master data with configurable TTL (e.g., 30 minutes)
- Implement retry logic for failed API calls

### 2. Purchase Requisition Creation

**Module: PR Creation Form**

**Fields Required:**
- PR Number (Auto-generated with format: PR-YYYY-MM-####)
- PR Date (Auto-populated, read-only)
- Requested By (Current user, auto-populated)
- Required Date (Date picker, mandatory)
- Requisition Type: Radio button selection
  - Inventory
  - Service
  - Fixed Asset
- Allocation Type: Radio button selection
  - Project (shows project dropdown)
  - Cost Center (shows cost center dropdown)
- Project/Cost Center: Dropdown (based on allocation type selection)
- Remarks: Text area (optional)
- Attachments: Multi-file upload (PDF, Excel, Word, Images - max 10MB per file)

**Line Items Grid:**
- Item/Service/Asset Code: Searchable dropdown (from SAP B1)
- Description: Auto-populated from SAP B1, editable
- Quantity: Numeric input
- Unit of Measure: From SAP B1
- Unit Price: From SAP B1, editable
- Total: Auto-calculated (Quantity × Unit Price)
- Account Code: Dropdown (G/L Accounts from SAP B1)
- Line Remarks: Text field (optional)

**Grid Features:**
- Add multiple lines
- Delete lines
- Copy line functionality
- Inline editing
- Running total at bottom

**Validation Rules:**
- At least one line item required
- Quantity must be > 0
- Required Date must be >= Current Date
- All mandatory fields must be filled
- Duplicate item check with warning (allow but warn)

### 3. Budget Control Mechanism

**Custom Budget Table Schema:**
```sql
CREATE TABLE BudgetMaster (
    BudgetID INT PRIMARY KEY AUTO_INCREMENT,
    FiscalYear INT NOT NULL,
    AllocationType VARCHAR(20) NOT NULL, -- 'Project' or 'CostCenter'
    AllocationCode VARCHAR(50) NOT NULL, -- Project Code or Cost Center Code
    AccountCode VARCHAR(50) NOT NULL,
    BudgetAmount DECIMAL(18,2) NOT NULL,
    StartDate DATE NOT NULL,
    EndDate DATE NOT NULL,
    Active BOOLEAN DEFAULT TRUE,
    CreatedDate DATETIME DEFAULT CURRENT_TIMESTAMP,
    CreatedBy VARCHAR(100),
    UNIQUE KEY unique_budget (FiscalYear, AllocationType, AllocationCode, AccountCode)
);
```

**Budget Consumption Calculation Logic:**

For each line item in the requisition, perform the following checks:

**Step 1: Get Available Budget**
```
Query BudgetMaster WHERE:
- FiscalYear = Current Fiscal Year
- AllocationType = PR.AllocationType
- AllocationCode = PR.AllocationCode
- AccountCode = LineItem.AccountCode
- Active = TRUE
- Current Date BETWEEN StartDate AND EndDate
```

**Step 2: Calculate Consumed Budget**
Query from SAP B1:
- All Purchase Orders (PO) where:
  - Project/CostCenter = Current PR allocation
  - AccountCode = LineItem.AccountCode
  - PO is open (DocStatus = 'O') OR partially delivered
  - Sum of (Quantity - DeliveredQty) × Price

- All Goods Receipt POs not yet invoiced:
  - Project/CostCenter = Current PR allocation
  - AccountCode = LineItem.AccountCode
  - Sum of line totals

- All AP Invoices:
  - Project/CostCenter = Current PR allocation
  - AccountCode = LineItem.AccountCode
  - DocStatus = 'O' (Open/Not fully paid)
  - Sum of line totals

**Step 3: Calculate Pending Requisitions**
Query from local PR database:
```
SELECT SUM(LineTotal) 
FROM PurchaseRequisitionLines PRL
JOIN PurchaseRequisitions PR ON PRL.PRID = PR.PRID
WHERE PR.AllocationType = Current AllocationType
  AND PR.AllocationCode = Current AllocationCode
  AND PRL.AccountCode = Current AccountCode
  AND PR.Status IN ('Pending', 'Approved', 'PartiallyApproved')
  AND PR.PRID != Current PRID (exclude current requisition)
```

**Step 4: Budget Check Formula**
```
Available Budget = BudgetAmount
Consumed = SAP_B1_Consumed + Pending_Requisitions
Requested = Current Line Item Total
Remaining = Available Budget - Consumed

IF (Requested > Remaining) THEN
    Block the requisition
    Show error message: "Budget exceeded for Account [AccountCode]. 
    Available: [Remaining], Requested: [Requested], 
    Shortage: [Requested - Remaining]"
ELSE
    Allow to proceed
END IF
```

**Budget Validation Triggers:**
- On clicking "Submit" button
- On adding/editing line items (real-time warning)
- Before each approval step (re-validate)

**Budget Override:**
- Allow Finance Manager or General Manager to override budget restrictions
- Log all override actions with reason
- Require additional remarks when overriding

### 4. Multi-Level Approval Workflows

**Workflow Configuration Table:**
```sql
CREATE TABLE ApprovalWorkflows (
    WorkflowID INT PRIMARY KEY AUTO_INCREMENT,
    RequisitionType VARCHAR(50), -- 'Inventory', 'Service', 'FixedAsset'
    AllocationType VARCHAR(50), -- 'Project', 'CostCenter'
    StepNumber INT,
    ApproverRole VARCHAR(100), -- Role name
    ApproverType VARCHAR(50), -- 'Fixed' or 'Dynamic'
    IsMandatory BOOLEAN DEFAULT TRUE
);
```

**Approval Workflows:**

**A. Inventory/Service - Project:**
1. **Initiator** → Status: Draft → User submits
2. **Project Manager** → Status: Pending PM Approval
3. **Operations Manager** → Status: Pending OM Approval
4. **Final Status:** Approved → Ready for PO creation

**B. Inventory/Service - Cost Center:**
1. **Initiator** → Status: Draft → User submits
2. **Cost Center Manager** → Status: Pending CCM Approval
3. **Final Status:** Approved → Ready for PO creation

**C. Fixed Asset - Project:**
1. **Initiator** → Status: Draft → User submits
2. **Project Manager** → Status: Pending PM Approval
3. **Operations Manager** → Status: Pending OM Approval
4. **Finance Manager** → Status: Pending FM Approval
5. **General Manager** → Status: Pending GM Approval
6. **Final Status:** Approved → Ready for PO creation

**D. Fixed Asset - Cost Center:**
1. **Initiator** → Status: Draft → User submits
2. **Cost Center Manager** → Status: Pending CCM Approval
3. **Finance Manager** → Status: Pending FM Approval
4. **General Manager** → Status: Pending GM Approval
5. **Final Status:** Approved → Ready for PO creation

**Approval Actions:**
- **Approve:** Move to next step
- **Reject:** Send back to initiator with rejection reason (mandatory)
- **Return for Revision:** Send back to previous approver with comments
- **Cancel:** Initiator can cancel before first approval only

**Dynamic Approver Assignment:**
- Project Manager: From Project master data in SAP B1
- Cost Center Manager: From Cost Center custom table or user assignment table
- Operations Manager: From system configuration
- Finance Manager: From system configuration
- General Manager: From system configuration

**Database Schema for Approval Tracking:**
```sql
CREATE TABLE PRApprovalHistory (
    ApprovalID INT PRIMARY KEY AUTO_INCREMENT,
    PRID INT NOT NULL,
    StepNumber INT NOT NULL,
    ApproverUserID INT NOT NULL,
    ApproverRole VARCHAR(100),
    Action VARCHAR(50), -- 'Approved', 'Rejected', 'Returned'
    ActionDate DATETIME DEFAULT CURRENT_TIMESTAMP,
    Comments TEXT,
    IPAddress VARCHAR(50),
    FOREIGN KEY (PRID) REFERENCES PurchaseRequisitions(PRID)
);
```

### 5. Email Notification System

**Email Triggers:**
- When PR is submitted (notify first approver)
- When PR is approved at any level (notify next approver)
- When PR is fully approved (notify initiator and procurement team)
- When PR is rejected (notify initiator)
- When PR is returned for revision (notify relevant person)

**Email Template Structure:**

**Subject:** Action Required: Purchase Requisition [PR-NUMBER] - [TYPE] for [PROJECT/COST CENTER]

**Body:**
```html
<!DOCTYPE html>
<html>
<head>
    <style>
        body { font-family: Arial, sans-serif; }
        .header { background-color: #0066cc; color: white; padding: 20px; }
        .content { padding: 20px; }
        .details-table { width: 100%; border-collapse: collapse; margin: 20px 0; }
        .details-table th, .details-table td { 
            border: 1px solid #ddd; 
            padding: 12px; 
            text-align: left; 
        }
        .details-table th { background-color: #f2f2f2; }
        .button { 
            background-color: #0066cc; 
            color: white; 
            padding: 15px 30px; 
            text-decoration: none; 
            border-radius: 5px; 
            display: inline-block;
            margin: 20px 0;
        }
        .footer { 
            background-color: #f2f2f2; 
            padding: 15px; 
            font-size: 12px; 
            color: #666;
        }
    </style>
</head>
<body>
    <div class="header">
        <h2>Purchase Requisition Approval Required</h2>
    </div>
    
    <div class="content">
        <p>Dear [APPROVER_NAME],</p>
        
        <p>A purchase requisition requires your approval:</p>
        
        <table class="details-table">
            <tr>
                <th>PR Number</th>
                <td>[PR_NUMBER]</td>
            </tr>
            <tr>
                <th>Requisition Type</th>
                <td>[TYPE]</td>
            </tr>
            <tr>
                <th>Requested By</th>
                <td>[INITIATOR_NAME]</td>
            </tr>
            <tr>
                <th>Request Date</th>
                <td>[REQUEST_DATE]</td>
            </tr>
            <tr>
                <th>Required Date</th>
                <td>[REQUIRED_DATE]</td>
            </tr>
            <tr>
                <th>Allocation</th>
                <td>[PROJECT/COST CENTER] - [CODE] - [NAME]</td>
            </tr>
            <tr>
                <th>Total Amount</th>
                <td>[CURRENCY] [TOTAL_AMOUNT]</td>
            </tr>
            <tr>
                <th>Remarks</th>
                <td>[REMARKS]</td>
            </tr>
        </table>
        
        <h3>Line Items:</h3>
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
                [LINE_ITEMS_ROWS]
            </tbody>
        </table>
        
        <h3>Attachments:</h3>
        <ul>
            [ATTACHMENTS_LIST]
        </ul>
        
        <h3>Budget Status:</h3>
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
                [BUDGET_STATUS_ROWS]
            </tbody>
        </table>
        
        <h3>Approval History:</h3>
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
                [APPROVAL_HISTORY_ROWS]
            </tbody>
        </table>
        
        <center>
            <a href="[APPROVAL_LINK]" class="button">Click Here to Review and Approve</a>
        </center>
        
        <p><strong>Note:</strong> This approval link is unique and secure. It will expire in 7 days.</p>
    </div>
    
    <div class="footer">
        <p>This is an automated email from the Purchase Requisition System.</p>
        <p>If you have any questions, please contact the procurement department.</p>
        <p>© [COMPANY_NAME] - All rights reserved</p>
    </div>
</body>
</html>
```

**Approval Link Generation:**
- Generate unique token for each approval action
- URL Format: `https://[domain]/approval/[encrypted_token]`
- Token should contain: PRID, ApproverUserID, StepNumber, ExpiryDate
- Encrypt token using AES-256 or JWT
- Token expires in 7 days

**Approval Link Handling:**
- When clicked, validate token
- Show approval page with all PR details pre-loaded
- Allow approver to view attachments inline
- Provide Approve/Reject/Return buttons
- Require comments for Reject/Return actions
- Log the action and send to next approver

### 6. User Interface - Folder Views

**Main Navigation:**
- Dashboard
- Create New PR
- My Requisitions
- Inbox (Pending Approvals) 
- In Progress
- Completed
- Reports
- Budget Management
- Admin Settings

**A. Inbox Folder (Pending Approvals)**
- **Purpose:** Show all PRs waiting for current user's approval
- **Filters:** 
  - PR Number
  - Requested By
  - Date Range
  - Requisition Type
  - Amount Range
- **Columns:**
  - PR Number (clickable)
  - Request Date
  - Requested By
  - Type (Inventory/Service/Fixed Asset)
  - Project/Cost Center
  - Total Amount
  - Days Pending
  - Priority Indicator (based on required date)
  - Action Buttons (Approve/Reject/View)
- **Features:**
  - Bulk approve functionality
  - Quick view modal
  - Sort by any column
  - Export to Excel
  - Badge showing count of pending items

**B. In Progress Folder**
- **Purpose:** Show PRs initiated by user or where user has approved but still pending other approvals
- **Filter:** 
  - Show only PRs where current user is initiator OR has already approved
  - Status: Not yet fully approved
- **Columns:**
  - PR Number (clickable)
  - Request Date
  - Type
  - Project/Cost Center
  - Total Amount
  - Current Status (e.g., "Pending Operations Manager Approval")
  - Current Approver Name
  - Days in Current Step
  - Progress Bar (visual showing completed steps)
- **Features:**
  - Cancel option (only for initiator and only before first approval)
  - Track button (shows approval history)
  - Reminder button (send reminder email to current approver)

**C. Completed Folder**
- **Purpose:** Show all approved PRs
- **Filter:**
  - My Approved PRs (where I was involved)
  - All Approved PRs (for admin/management)
- **Columns:**
  - PR Number (clickable)
  - Request Date
  - Approval Date
  - Requested By
  - Type
  - Project/Cost Center
  - Total Amount
  - Converted to PO (Yes/No)
  - PO Number (if converted)
  - Status (Approved/Converted to PO/Partially Received/Fully Received)
- **Actions:**
  - View Details
  - Download PDF
  - Create Purchase Order (for procurement team)
  - View Related PO (if converted)

**D. My Requisitions**
- **Purpose:** All PRs created by current user regardless of status
- **Status Tabs:**
  - Draft
  - Submitted
  - In Approval
  - Approved
  - Rejected
  - Cancelled
- **Features:**
  - Edit Draft PRs
  - Copy to New PR
  - Cancel submitted PRs (before first approval)
  - View rejection reasons
  - Resubmit rejected PRs

### 7. Purchase Order Creation (Post-Approval)

**Requirement:** After PR is fully approved, procurement team can convert it to a Purchase Order in SAP B1

**Features:**
- **Convert to PO Button:** Available in completed folder
- **Vendor Selection:** 
  - Search and select vendor from SAP B1 Business Partners
  - Endpoint: `/BusinessPartners` with filter for CardType = 'cSupplier'
- **PO Creation Process:**
  1. Map PR lines to PO lines
  2. Pre-fill with PR data (items, quantities, descriptions, accounts)
  3. Allow editing prices (if different from PR)
  4. Select payment terms, delivery date
  5. Call SAP B1 Service Layer: POST `/PurchaseOrders`
  6. Update PR status to "Converted to PO"
  7. Store PO DocEntry in PR record
- **Partial Conversion:** Allow converting partial quantities if needed
- **Validation:**
  - Vendor must be selected
  - All PR lines must be mapped
  - Delivery date must be >= Required date from PR

**SAP B1 Purchase Order Payload:**
```json
{
    "CardCode": "V00001",
    "DocDate": "2025-11-11",
    "DocDueDate": "2025-11-20",
    "RequriedDate": "2025-11-25",
    "Comments": "Created from PR-2025-11-0001",
    "U_PRID": "PR-2025-11-0001",
    "DocumentLines": [
        {
            "ItemCode": "ITEM001",
            "Quantity": 10,
            "UnitPrice": 100.00,
            "WarehouseCode": "WH01",
            "ProjectCode": "PRJ001",
            "AccountCode": "510001",
            "CostingCode": "CC001"
        }
    ]
}
```

### 8. Reports and Analytics

**Required Reports:**

**A. PR Summary Report**
- Filters: Date range, Status, Type, Project/Cost Center, User
- Metrics:
  - Total number of PRs
  - Total value
  - Average approval time
  - Status breakdown (pie chart)
  - PRs by type (bar chart)

**B. Budget Utilization Report**
- By Project/Cost Center
- By Account
- Show: Budget, Consumed, Pending, Available, Utilization %
- Color coding: Green (<80%), Yellow (80-95%), Red (>95%)
- Drill-down to PR details

**C. Approval Turnaround Time**
- Average days per approval step
- Bottleneck identification
- By approver performance

**D. Pending PR Aging**
- PRs pending > 3 days
- PRs pending > 7 days
- PRs pending > 14 days
- Highlight overdue items

**E. Audit Trail Report**
- All actions on PRs
- User activity log
- Date/time stamps
- IP addresses

### 9. Database Schema

**Core Tables:**

```sql
-- Users Table
CREATE TABLE Users (
    UserID INT PRIMARY KEY AUTO_INCREMENT,
    Username VARCHAR(100) UNIQUE NOT NULL,
    Email VARCHAR(255) UNIQUE NOT NULL,
    FullName VARCHAR(255) NOT NULL,
    Department VARCHAR(100),
    Role VARCHAR(50), -- 'Initiator', 'ProjectManager', 'CostCenterManager', etc.
    IsActive BOOLEAN DEFAULT TRUE,
    SAPUserCode VARCHAR(50), -- Link to SAP B1 user
    CreatedDate DATETIME DEFAULT CURRENT_TIMESTAMP,
    PasswordHash VARCHAR(255) NOT NULL
);

-- Purchase Requisitions Table
CREATE TABLE PurchaseRequisitions (
    PRID INT PRIMARY KEY AUTO_INCREMENT,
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
    CreatedDate DATETIME DEFAULT CURRENT_TIMESTAMP,
    LastModifiedDate DATETIME,
    LastModifiedBy INT,
    FOREIGN KEY (RequestedByUserID) REFERENCES Users(UserID)
);

-- PR Line Items Table
CREATE TABLE PurchaseRequisitionLines (
    LineID INT PRIMARY KEY AUTO_INCREMENT,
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
    AttachmentID INT PRIMARY KEY AUTO_INCREMENT,
    PRID INT NOT NULL,
    FileName VARCHAR(255) NOT NULL,
    FileSize INT,
    FilePath TEXT NOT NULL,
    FileType VARCHAR(50),
    UploadedDate DATETIME DEFAULT CURRENT_TIMESTAMP,
    UploadedBy INT,
    FOREIGN KEY (PRID) REFERENCES PurchaseRequisitions(PRID) ON DELETE CASCADE
);

-- Approval History Table (as shown earlier)

-- Approval Tokens Table
CREATE TABLE ApprovalTokens (
    TokenID INT PRIMARY KEY AUTO_INCREMENT,
    Token VARCHAR(500) UNIQUE NOT NULL,
    PRID INT NOT NULL,
    ApproverUserID INT NOT NULL,
    StepNumber INT NOT NULL,
    ExpiryDate DATETIME NOT NULL,
    IsUsed BOOLEAN DEFAULT FALSE,
    UsedDate DATETIME,
    CreatedDate DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (PRID) REFERENCES PurchaseRequisitions(PRID)
);

-- Budget Master Table (as shown earlier)

-- Budget Transaction Log
CREATE TABLE BudgetTransactionLog (
    LogID INT PRIMARY KEY AUTO_INCREMENT,
    FiscalYear INT NOT NULL,
    AllocationType VARCHAR(20) NOT NULL,
    AllocationCode VARCHAR(50) NOT NULL,
    AccountCode VARCHAR(50) NOT NULL,
    TransactionType VARCHAR(50), -- 'PR', 'PO', 'GRPO', 'Invoice'
    DocumentNumber VARCHAR(50),
    TransactionDate DATE,
    Amount DECIMAL(18,2),
    Status VARCHAR(50), -- 'Pending', 'Committed', 'Consumed'
    CreatedDate DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- System Configuration Table
CREATE TABLE SystemConfiguration (
    ConfigKey VARCHAR(100) PRIMARY KEY,
    ConfigValue TEXT,
    Description TEXT,
    LastModifiedDate DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Role Assignments Table
CREATE TABLE RoleAssignments (
    AssignmentID INT PRIMARY KEY AUTO_INCREMENT,
    UserID INT NOT NULL,
    RoleType VARCHAR(100), -- 'ProjectManager', 'CostCenterManager', etc.
    ReferenceType VARCHAR(50), -- 'Project', 'CostCenter', 'Global'
    ReferenceCode VARCHAR(50), -- Project code or Cost Center code
    IsActive BOOLEAN DEFAULT TRUE,
    EffectiveDate DATE,
    ExpiryDate DATE,
    FOREIGN KEY (UserID) REFERENCES Users(UserID)
);
```

### 10. Security and Access Control

**Role-Based Access Control:**

**Roles:**
1. **Initiator:** Can create and submit PRs
2. **Project Manager:** Can approve project-based PRs
3. **Cost Center Manager:** Can approve cost center-based PRs
4. **Operations Manager:** Can approve inventory/service PRs for projects
5. **Finance Manager:** Can approve fixed asset PRs, manage budgets
6. **General Manager:** Final approver for fixed assets
7. **Procurement Officer:** Can convert PRs to POs
8. **Admin:** System configuration, user management
9. **Viewer:** Read-only access to reports

**Access Control Matrix:**
- Each role has specific permissions (Create, Read, Update, Delete, Approve)
- Users can have multiple roles
- Role assignment can be project/cost center specific or global

**Security Features:**
- Password complexity requirements
- Session timeout (30 minutes)
- Account lockout after 5 failed login attempts
- SSL/TLS encryption for all communications
- SQL injection prevention (parameterized queries)
- XSS protection
- CSRF tokens for forms
- File upload validation (size, type, malware scan)
- Audit logging for all critical actions
- IP whitelisting for SAP B1 connections

### 11. SAP B1 Integration Details

**Authentication:**
```javascript
// Login to SAP B1 Service Layer
POST https://[sap-server]:50000/b1s/v1/Login
Content-Type: application/json

{
    "CompanyDB": "SBODEMOUS",
    "UserName": "manager",
    "Password": "password"
}

// Response includes SessionId and Timeout
// Store SessionId for subsequent requests
```

**Session Management:**
- Store session in server memory or Redis
- Refresh session before timeout
- Handle session expiry gracefully
- Implement connection pooling

**Error Handling:**
- Retry logic for transient failures
- Circuit breaker pattern
- Fallback to cached data when appropriate
- Log all integration errors
- User-friendly error messages

**Key Integration Points:**

1. **Get Items:**
   ```
   GET /b1s/v1/Items?$select=ItemCode,ItemName,ItemsGroupCode,ItemPrices,InventoryUOM&$filter=Frozen eq 'tNO' and ItemType eq 'itItems'
   ```

2. **Get Service Items:**
   ```
   GET /b1s/v1/Items?$select=ItemCode,ItemName,ItemsGroupCode,ItemPrices&$filter=Frozen eq 'tNO' and ItemType eq 'itService'
   ```

3. **Get Projects:**
   ```
   GET /b1s/v1/Projects?$select=Code,Name,Active
   ```

4. **Get Business Partners (Vendors):**
   ```
   GET /b1s/v1/BusinessPartners?$select=CardCode,CardName,CardType&$filter=CardType eq 'cSupplier' and Frozen eq 'tNO'
   ```

5. **Get Chart of Accounts:**
   ```
   GET /b1s/v1/ChartOfAccounts?$select=Code,Name,ActiveAccount&$filter=ActiveAccount eq 'tYes'
   ```

6. **Create Purchase Order:**
   ```
   POST /b1s/v1/PurchaseOrders
   Content-Type: application/json
   
   {
       "CardCode": "V00001",
       "DocDate": "2025-11-11",
       "DocumentLines": [...]
   }
   ```

7. **Get PO Status:**
   ```
   GET /b1s/v1/PurchaseOrders(DocEntry)
   ```

### 12. Implementation Steps & Deliverables

**Phase 1: Setup & Foundation (Week 1)**
- Setup project structure
- Configure database
- Implement authentication & authorization
- Create user management module
- Setup SAP B1 connection and test integration

**Phase 2: Master Data & PR Creation (Week 2)**
- Implement SAP B1 master data retrieval
- Create PR form with all fields
- Implement line item grid
- Add file upload functionality
- Create draft save functionality

**Phase 3: Budget Control (Week 3)**
- Create budget management UI
- Implement budget tables
- Build budget checking logic
- Create budget consumption calculation
- Implement budget override workflow

**Phase 4: Approval Workflows (Week 4)**
- Implement workflow engine
- Create approval tracking
- Build approval UI pages
- Implement email notification system
- Create approval tokens and links

**Phase 5: Folder Views & Dashboard (Week 5)**
- Build Inbox folder
- Build In Progress folder
- Build Completed folder
- Create My Requisitions view
- Implement dashboard with metrics

**Phase 6: PO Creation & Reports (Week 6)**
- Build PO creation from PR
- Implement SAP B1 PO posting
- Create all required reports
- Build budget utilization dashboard
- Implement audit trail

**Phase 7: Testing & Documentation (Week 7)**
- Unit testing
- Integration testing with SAP B1
- User acceptance testing
- Performance testing
- Create user manual and technical documentation

**Deliverables:**
1. Fully functional web application
2. Database with sample data
3. SAP B1 integration layer
4. User manual (PDF)
5. Technical documentation
6. Admin guide for configuration
7. API documentation
8. Deployment guide
9. Test cases and results
10. Training materials

### 13. Configuration Requirements

**System Configuration Items:**
- Email SMTP settings
- SAP B1 connection parameters (server, port, company DB)
- Default currency
- Fiscal year definition
- File upload limits
- Session timeout
- Password policy
- PR number format
- Email templates
- Approval timeout settings (e.g., auto-escalate after 7 days)

**Admin Configuration UI:**
- Manage users and roles
- Assign project managers to projects
- Assign cost center managers
- Define global approvers (Operations, Finance, GM)
- Configure budget templates
- Manage approval workflow steps
- Configure email templates
- System logs viewer

### 14. Performance Requirements

- Page load time: < 2 seconds
- PR submission: < 3 seconds
- Budget check: < 2 seconds
- SAP B1 API calls: < 5 seconds
- Email delivery: < 30 seconds
- Support 100+ concurrent users
- Database response time: < 1 second for queries

### 15. Special Considerations

**Multi-Company Support:**
- If needed, add CompanyID field to all tables
- Filter all queries by company
- Separate budget tables by company

**Multi-Currency:**
- Store base currency in PR header
- Add exchange rate field
- Convert amounts for budget checking
- Show amounts in both currencies

**Localization:**
- Support English and Arabic UI
- RTL support for Arabic
- Date format based on locale
- Number format based on locale

**Mobile Responsiveness:**
- Responsive design for all screens
- Touch-friendly approval buttons
- Mobile-optimized email templates
- Push notifications (optional)

**Offline Capability (Optional):**
- Save draft PRs locally
- Sync when online
- Queue approval actions

### 16. Testing Checklist

**Functional Testing:**
- [ ] User login and authentication
- [ ] PR creation for all types (Inventory, Service, Fixed Asset)
- [ ] PR submission with budget check
- [ ] Approval workflow for all scenarios
- [ ] Email notifications sent correctly
- [ ] Approval via email link
- [ ] Budget calculation accuracy
- [ ] SAP B1 master data retrieval
- [ ] PO creation in SAP B1
- [ ] File upload and download
- [ ] All folder views display correct data
- [ ] Reports generate correctly
- [ ] Budget management functions

**Integration Testing:**
- [ ] SAP B1 connection stability
- [ ] Session management
- [ ] Error handling for SAP B1 failures
- [ ] Data consistency between app and SAP B1

**Security Testing:**
- [ ] SQL injection attempts
- [ ] XSS attempts
- [ ] CSRF protection
- [ ] Session hijacking prevention
- [ ] File upload security
- [ ] Role-based access enforcement

**Performance Testing:**
- [ ] Load testing with 100 concurrent users
- [ ] Database query optimization
- [ ] API response times
- [ ] Memory leak detection

**User Acceptance Testing:**
- [ ] Test with actual users
- [ ] Validate business logic
- [ ] Confirm UI/UX meets requirements
- [ ] Test all approval scenarios end-to-end

---

## Final Notes for Claude Code

**Development Approach:**
1. Start with database schema creation
2. Build backend API endpoints
3. Create frontend components
4. Integrate SAP B1 connections
5. Implement email system
6. Add approval workflows
7. Build budget control logic
8. Create reporting modules
9. Test thoroughly at each step

**Code Quality Standards:**
- Write clean, commented code
- Follow MVC or similar architecture pattern
- Use async/await for asynchronous operations
- Implement proper error handling with try-catch
- Use environment variables for configuration
- Implement logging (Winston or similar)
- Write reusable functions
- Follow naming conventions
- Add input validation on both frontend and backend

**Best Practices:**
- Separate concerns (business logic, data access, presentation)
- Use ORM (Sequelize, TypeORM) for database operations
- Implement DTOs for data transfer
- Use middleware for authentication and authorization
- Implement rate limiting for APIs
- Add request validation
- Use connection pooling for database
- Cache frequently accessed data
- Optimize database indexes
- Implement pagination for large datasets

**Documentation:**
- Document all API endpoints
- Comment complex business logic
- Create README with setup instructions
- Document environment variables
- Create database diagram
- Document approval workflow diagrams
- Create user journey flows

**Git Strategy:**
- Use feature branches
- Commit frequently with clear messages
- Tag releases
- Maintain changelog

This is a complex enterprise system. Take time to architect it properly before coding. Feel free to ask questions about any unclear requirements. Good luck with the implementation!
