import axios, { AxiosInstance, AxiosError } from 'axios';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:3000/api';

class ApiService {
    private axiosInstance: AxiosInstance;

    constructor() {
        this.axiosInstance = axios.create({
            baseURL: API_BASE_URL,
            timeout: 30000,
            headers: {
                'Content-Type': 'application/json',
            },
        });

        // Request interceptor to add auth token
        this.axiosInstance.interceptors.request.use(
            (config) => {
                const token = localStorage.getItem('token');
                if (token) {
                    config.headers.Authorization = `Bearer ${token}`;
                }
                return config;
            },
            (error) => {
                return Promise.reject(error);
            }
        );

        // Response interceptor for error handling
        this.axiosInstance.interceptors.response.use(
            (response) => response,
            (error: AxiosError) => {
                if (error.response?.status === 401) {
                    // Unauthorized - redirect to login
                    localStorage.removeItem('token');
                    window.location.href = '/login';
                }
                return Promise.reject(error);
            }
        );
    }

    // Generic methods
    async get<T>(url: string, params?: any): Promise<T> {
        const response = await this.axiosInstance.get<T>(url, { params });
        return response.data;
    }

    async post<T>(url: string, data?: any): Promise<T> {
        const response = await this.axiosInstance.post<T>(url, data);
        return response.data;
    }

    async put<T>(url: string, data?: any): Promise<T> {
        const response = await this.axiosInstance.put<T>(url, data);
        return response.data;
    }

    async delete<T>(url: string): Promise<T> {
        const response = await this.axiosInstance.delete<T>(url);
        return response.data;
    }

    // Auth methods
    async login(username: string, password: string): Promise<any> {
        return this.post('/auth/login', { username, password });
    }

    async register(userData: any): Promise<any> {
        return this.post('/auth/register', userData);
    }

    async getProfile(): Promise<any> {
        return this.get('/auth/profile');
    }

    // PR methods
    async createPR(prData: any): Promise<any> {
        return this.post('/pr', prData);
    }

    async getPR(id: number): Promise<any> {
        return this.get(`/pr/${id}`);
    }

    async getMyPRs(): Promise<any> {
        return this.get('/pr/my-prs');
    }

    async getPendingApprovals(): Promise<any> {
        return this.get('/pr/pending-approvals');
    }

    // Approval methods
    async processApproval(prId: number, action: string, comments?: string): Promise<any> {
        return this.post(`/approval/${prId}/process`, { action, comments });
    }

    async getWorkflowStatus(prId: number): Promise<any> {
        return this.get(`/approval/${prId}/workflow`);
    }

    async getApprovalHistory(prId: number): Promise<any> {
        return this.get(`/approval/${prId}/history`);
    }

    // Budget methods
    async checkBudget(budgetData: any): Promise<any> {
        return this.post('/budget/check', budgetData);
    }

    async createBudget(budgetData: any): Promise<any> {
        return this.post('/budget', budgetData);
    }

    async getBudgetUtilization(filters?: any): Promise<any> {
        return this.get('/budget/utilization', filters);
    }

    // SAP B1 methods
    async getItems(): Promise<any> {
        return this.get('/sap/items');
    }

    async getServiceItems(): Promise<any> {
        return this.get('/sap/service-items');
    }

    async getProjects(): Promise<any> {
        return this.get('/sap/projects');
    }

    async getAccounts(): Promise<any> {
        return this.get('/sap/accounts');
    }

    async getVendors(): Promise<any> {
        return this.get('/sap/vendors');
    }
}

export default new ApiService();
