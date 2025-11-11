# Purchase Requisition System with SAP B1 Integration

A comprehensive web-based Purchase Requisition application with multi-level approval workflows, SAP Business One integration, and budget control mechanisms.

## 📋 Features

- **Multi-Level Approval Workflows**: Different approval paths based on requisition type and allocation
- **SAP Business One Integration**: Real-time master data sync and PO creation
- **Budget Control**: Automatic budget checking and consumption tracking
- **Email Notifications**: Automated email alerts for approvals and status changes
- **Role-Based Access Control**: Secure access based on user roles
- **Comprehensive Reporting**: Budget utilization, approval tracking, and audit trails

## 🛠️ Technology Stack

### Backend
- **Node.js** with **Express.js**
- **TypeScript** for type safety
- **PostgreSQL** database
- **SAP B1 Service Layer** REST API integration
- **NodeMailer** for email services
- **JWT** authentication

### Frontend
- **React** with **TypeScript**
- **Material-UI** components
- **Redux Toolkit** for state management
- **Axios** for API calls
- **Formik** & **Yup** for form validation

## 📁 Project Structure

```
purchaserequisition/
├── backend/                    # Backend API
│   ├── src/
│   │   ├── config/            # Configuration files
│   │   ├── controllers/       # Route controllers
│   │   ├── middleware/        # Express middleware
│   │   ├── models/            # TypeScript interfaces
│   │   ├── routes/            # API routes
│   │   ├── services/          # Business logic
│   │   ├── utils/             # Utility functions
│   │   └── app.ts             # Main application file
│   ├── logs/                  # Application logs
│   ├── uploads/               # File uploads
│   ├── package.json
│   └── tsconfig.json
├── frontend/                   # React frontend
│   ├── src/
│   │   ├── components/        # React components
│   │   ├── pages/             # Page components
│   │   ├── services/          # API services
│   │   ├── store/             # Redux store
│   │   ├── types/             # TypeScript types
│   │   └── App.tsx            # Main app component
│   ├── package.json
│   └── tsconfig.json
├── database/                   # Database scripts
│   └── schema.sql             # Database schema
└── README.md
```

## 🚀 Getting Started

### Prerequisites

- Node.js (v18 or higher)
- PostgreSQL (v13 or higher)
- SAP Business One with Service Layer enabled
- SMTP server for email notifications

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd purchaserequisition
   ```

2. **Setup Database**
   ```bash
   # Create PostgreSQL database
   createdb purchase_requisition

   # Run schema script
   psql -d purchase_requisition -f database/schema.sql
   ```

3. **Backend Setup**
   ```bash
   cd backend

   # Install dependencies
   npm install

   # Create .env file (see .env.example)
   cp .env.example .env

   # Edit .env with your configuration
   nano .env

   # Build TypeScript
   npm run build

   # Start development server
   npm run dev

   # Or start production server
   npm start
   ```

4. **Frontend Setup**
   ```bash
   cd frontend

   # Install dependencies
   npm install

   # Create .env file
   cp .env.example .env

   # Start development server
   npm start
   ```

## ⚙️ Configuration

### Backend Environment Variables

Create a `.env` file in the `backend` directory:

```env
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

# JWT Configuration
JWT_SECRET=your-secret-key-change-this-in-production
JWT_EXPIRY=24h

# File Upload
MAX_FILE_SIZE=10485760
UPLOAD_PATH=./uploads
```

### Frontend Environment Variables

Create a `.env` file in the `frontend` directory:

```env
REACT_APP_API_URL=http://localhost:3000/api
REACT_APP_COMPANY_NAME=Your Company Name
```

## 📊 Database Schema

The system uses the following main tables:

- **Users**: User accounts and roles
- **PurchaseRequisitions**: Main PR records
- **PurchaseRequisitionLines**: PR line items
- **PRApprovalHistory**: Approval audit trail
- **BudgetMaster**: Budget allocations
- **ApprovalWorkflows**: Workflow configuration
- **SystemConfiguration**: System settings

See `database/schema.sql` for complete schema.

## 🔐 User Roles

- **Initiator**: Create and submit PRs
- **Project Manager**: Approve project-based PRs
- **Cost Center Manager**: Approve cost center PRs
- **Operations Manager**: Approve inventory/service PRs
- **Finance Manager**: Approve fixed asset PRs
- **General Manager**: Final approval for fixed assets
- **Procurement Officer**: Convert PRs to POs
- **Admin**: System administration
- **Viewer**: Read-only access

## 📝 API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - User login
- `GET /api/auth/profile` - Get user profile
- `POST /api/auth/change-password` - Change password

### Purchase Requisitions
- `POST /api/pr` - Create new PR
- `GET /api/pr/:id` - Get PR by ID
- `GET /api/pr/my-prs` - Get user's PRs
- `GET /api/pr/pending-approvals` - Get pending approvals

### Approvals
- `POST /api/approval/:id/process` - Approve/reject PR
- `GET /api/approval/:id/workflow` - Get workflow status
- `GET /api/approval/:id/history` - Get approval history

### Budget
- `POST /api/budget/check` - Check budget availability
- `POST /api/budget` - Create budget
- `GET /api/budget/utilization` - Get budget utilization

### SAP B1 Master Data
- `GET /api/sap/items` - Get inventory items
- `GET /api/sap/service-items` - Get service items
- `GET /api/sap/projects` - Get projects
- `GET /api/sap/accounts` - Get chart of accounts
- `GET /api/sap/vendors` - Get vendors

## 🔄 Approval Workflows

### Inventory/Service - Project
1. Project Manager
2. Operations Manager

### Inventory/Service - Cost Center
1. Cost Center Manager

### Fixed Asset - Project
1. Project Manager
2. Operations Manager
3. Finance Manager
4. General Manager

### Fixed Asset - Cost Center
1. Cost Center Manager
2. Finance Manager
3. General Manager

## 💰 Budget Control

The system automatically:
- Checks budget availability before PR submission
- Calculates consumed budget from SAP B1 (open POs, invoices)
- Tracks pending requisitions
- Prevents budget overruns
- Allows budget overrides by authorized users

## 📧 Email Notifications

Automated emails are sent for:
- PR submission (to first approver)
- Approval required (to next approver)
- PR approved (to initiator)
- PR rejected (to initiator with reason)
- Budget exceeded alerts

## 🔍 Testing

### Backend Tests
```bash
cd backend
npm test
```

### Frontend Tests
```bash
cd frontend
npm test
```

## 📦 Deployment

### Production Build

**Backend:**
```bash
cd backend
npm run build
NODE_ENV=production npm start
```

**Frontend:**
```bash
cd frontend
npm run build
# Serve the build folder with your web server
```

### Docker Deployment (Optional)

Create `Dockerfile` and `docker-compose.yml` for containerized deployment.

## 🐛 Troubleshooting

### SAP B1 Connection Issues
- Verify SAP Service Layer is running
- Check SSL certificates
- Ensure firewall allows connections
- Verify SAP credentials

### Database Connection Issues
- Verify PostgreSQL is running
- Check connection parameters
- Ensure database exists
- Check user permissions

### Email Issues
- Verify SMTP settings
- Check firewall/network
- Test email credentials
- Review email service logs

## 📚 Additional Documentation

- [API Documentation](./docs/API.md) (to be created)
- [Deployment Guide](./docs/DEPLOYMENT.md) (to be created)
- [User Manual](./docs/USER_MANUAL.md) (to be created)

## 🤝 Contributing

1. Create a feature branch
2. Make your changes
3. Test thoroughly
4. Submit a pull request

## 📄 License

Proprietary - All rights reserved

## 👥 Support

For support and questions:
- Email: support@company.com
- Documentation: [Internal Wiki]
- Issue Tracker: [GitHub Issues]

## 🎯 Roadmap

- [ ] Mobile responsive design improvements
- [ ] Push notifications
- [ ] Advanced reporting and analytics
- [ ] Multi-language support
- [ ] Integration with additional ERP systems
- [ ] Automated PO creation
- [ ] Vendor portal

---

**Version:** 1.0.0
**Last Updated:** 2025-01-11
**Developed by:** [Your Company/Team Name]
