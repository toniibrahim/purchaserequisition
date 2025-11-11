import dotenv from 'dotenv';

dotenv.config();

export interface SAPB1Config {
    baseURL: string;
    companyDB: string;
    username: string;
    password: string;
}

export const sapb1Config: SAPB1Config = {
    baseURL: process.env.SAP_B1_BASE_URL || 'https://localhost:50000/b1s/v1',
    companyDB: process.env.SAP_B1_COMPANY_DB || 'SBODEMOUS',
    username: process.env.SAP_B1_USERNAME || 'manager',
    password: process.env.SAP_B1_PASSWORD || '',
};

// Validate SAP B1 configuration
export const validateSAPB1Config = (): boolean => {
    if (!sapb1Config.baseURL || !sapb1Config.companyDB ||
        !sapb1Config.username || !sapb1Config.password) {
        console.error('SAP B1 configuration is incomplete');
        return false;
    }
    return true;
};

export default sapb1Config;
