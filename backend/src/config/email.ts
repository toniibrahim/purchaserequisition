import dotenv from 'dotenv';

dotenv.config();

export interface EmailConfig {
    host: string;
    port: number;
    secure: boolean;
    auth: {
        user: string;
        pass: string;
    };
    fromName: string;
    fromEmail: string;
}

export const emailConfig: EmailConfig = {
    host: process.env.EMAIL_HOST || 'smtp.office365.com',
    port: parseInt(process.env.EMAIL_PORT || '587'),
    secure: process.env.EMAIL_SECURE === 'true',
    auth: {
        user: process.env.EMAIL_USER || 'notifications@company.com',
        pass: process.env.EMAIL_PASSWORD || '',
    },
    fromName: process.env.EMAIL_FROM_NAME || 'Purchase Requisition System',
    fromEmail: process.env.EMAIL_USER || 'notifications@company.com',
};

// Validate email configuration
export const validateEmailConfig = (): boolean => {
    if (!emailConfig.host || !emailConfig.auth.user || !emailConfig.auth.pass) {
        console.error('Email configuration is incomplete');
        return false;
    }
    return true;
};

export default emailConfig;
