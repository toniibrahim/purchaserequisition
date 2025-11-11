# User Management Guide

## Overview

The Purchase Requisition System includes comprehensive user management features for controlling access, assigning roles, and managing approvers.

## User Roles

The system supports the following roles:

- **Initiator**: Create and submit purchase requisitions
- **Project Manager**: Approve PRs for specific projects
- **Cost Center Manager**: Approve PRs for specific cost centers
- **Operations Manager**: Approve inventory and service PRs (global)
- **Finance Manager**: Approve fixed asset PRs (global)
- **General Manager**: Final approval for fixed assets (global)
- **Procurement Officer**: Convert approved PRs to Purchase Orders
- **Admin**: Full system access and user management
- **Viewer**: Read-only access

## Role Assignments

### Dynamic Approvers

Dynamic approvers are assigned to specific projects or cost centers:

1. **Project Manager**
   - Assigned to specific projects
   - Can approve PRs for assigned projects only
   - First step in project-based approval workflows

2. **Cost Center Manager**
   - Assigned to specific cost centers
   - Can approve PRs for assigned cost centers only
   - First step in cost center-based workflows

### Fixed Approvers

Fixed approvers have global approval authority:

1. **Operations Manager**
   - Approves all inventory and service PRs
   - Second step for project-based inventory/service PRs

2. **Finance Manager**
   - Approves all fixed asset PRs
   - Third step for fixed asset PRs

3. **General Manager**
   - Final approval for all fixed asset PRs
   - Fourth step for fixed asset PRs

## API Endpoints

### User Management

```
GET    /api/user-management/users              - Get all users
GET    /api/user-management/users/:id          - Get user by ID
PUT    /api/user-management/users/:id          - Update user
POST   /api/user-management/users/:id/reset-password - Reset password
```

### Role Assignments

```
POST   /api/user-management/role-assignments           - Create assignment
GET    /api/user-management/role-assignments           - Get assignments
DELETE /api/user-management/role-assignments/:id       - Deactivate assignment
```

### Approver Queries

```
GET    /api/user-management/approvers/:allocationType/:allocationCode  - Get approvers by allocation
GET    /api/user-management/approvers/role/:role                       - Get approvers by role
GET    /api/user-management/approval-matrix                            - Get approval matrix
```

## Creating Role Assignments

### Assign Project Manager

```json
POST /api/user-management/role-assignments

{
  "userid": 5,
  "roletype": "ProjectManager",
  "referencetype": "Project",
  "referencecode": "PRJ001",
  "effectivedate": "2025-01-01",
  "expirydate": null
}
```

### Assign Cost Center Manager

```json
POST /api/user-management/role-assignments

{
  "userid": 7,
  "roletype": "CostCenterManager",
  "referencetype": "CostCenter",
  "referencecode": "CC-100",
  "effectivedate": "2025-01-01",
  "expirydate": null
}
```

## Approval Matrix

The approval matrix shows the complete workflow for each requisition type:

| Requisition Type | Allocation | Step 1 | Step 2 | Step 3 | Step 4 |
|-----------------|------------|--------|--------|--------|--------|
| Inventory | Project | PM | OM | - | - |
| Inventory | Cost Center | CCM | - | - | - |
| Service | Project | PM | OM | - | - |
| Service | Cost Center | CCM | - | - | - |
| Fixed Asset | Project | PM | OM | FM | GM |
| Fixed Asset | Cost Center | CCM | FM | GM | - |

**Legend:**
- PM = Project Manager
- CCM = Cost Center Manager
- OM = Operations Manager
- FM = Finance Manager
- GM = General Manager

## Querying Approvers

### Get Approvers for a Project

```bash
GET /api/user-management/approvers/Project/PRJ001
```

Response:
```json
{
  "success": true,
  "data": [
    {
      "userid": 5,
      "fullname": "John Smith",
      "email": "john.smith@company.com",
      "department": "Engineering",
      "roletype": "ProjectManager",
      "referencecode": "PRJ001"
    }
  ]
}
```

### Get All Operations Managers

```bash
GET /api/user-management/approvers/role/OperationsManager
```

## Access Control

### Required Permissions

- **View Users**: Any authenticated user
- **Create/Update Users**: Admin only
- **Create Role Assignments**: Admin or General Manager
- **View Approval Matrix**: Any authenticated user

## Best Practices

1. **Regular Audits**: Review role assignments quarterly
2. **Expiry Dates**: Set expiry dates for temporary assignments
3. **Least Privilege**: Assign minimum required roles
4. **Document Changes**: Keep record of all role changes
5. **Backup Approvers**: Assign backup approvers for critical roles

## Troubleshooting

### No Approver Found Error

If a PR fails with "No approver found", check:

1. Role assignment exists for the project/cost center
2. Assignment is active (IsActive = TRUE)
3. Assignment has not expired
4. User account is active

### Multiple Approvers

If multiple users have the same role for a project:
- System selects the first active assignment
- Consider using effective dates to manage transitions
- Deactivate old assignments when reassigning

## Security Considerations

1. **Password Policies**: Enforce strong passwords
2. **Session Management**: JWT tokens expire after 24 hours
3. **Audit Logging**: All user changes are logged
4. **Role Separation**: Prevent users from approving their own PRs

## Examples

### Complete User Setup Workflow

1. Create user account
```json
POST /api/auth/register
{
  "username": "jsmith",
  "email": "jsmith@company.com",
  "fullname": "John Smith",
  "department": "Engineering",
  "role": "Initiator",
  "password": "SecureP@ss123"
}
```

2. Assign as Project Manager
```json
POST /api/user-management/role-assignments
{
  "userid": 5,
  "roletype": "ProjectManager",
  "referencetype": "Project",
  "referencecode": "PRJ001"
}
```

3. Verify assignments
```bash
GET /api/user-management/users/5
```

---

For more information, see the [API Documentation](./API.md)
