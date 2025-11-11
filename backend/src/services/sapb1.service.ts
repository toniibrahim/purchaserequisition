import axios, { AxiosInstance } from 'axios';
import NodeCache from 'node-cache';
import { sapb1Config, SAPB1Config } from '../config/sapb1';

interface SAPSession {
    sessionId: string;
    sessionTimeout: number;
    lastActivity: Date;
}

class SAPB1Service {
    private axiosInstance: AxiosInstance;
    private config: SAPB1Config;
    private session: SAPSession | null = null;
    private cache: NodeCache;

    constructor(config: SAPB1Config) {
        this.config = config;
        this.axiosInstance = axios.create({
            baseURL: config.baseURL,
            timeout: 30000,
            headers: {
                'Content-Type': 'application/json',
            },
            // Disable SSL verification for development (enable in production)
            httpsAgent: new (require('https').Agent)({
                rejectUnauthorized: false
            })
        });

        // Cache with 30 minute TTL
        this.cache = new NodeCache({ stdTTL: 1800 });

        // Response interceptor for session management
        this.axiosInstance.interceptors.response.use(
            (response) => response,
            async (error) => {
                if (error.response?.status === 401) {
                    // Session expired, re-login
                    await this.login();
                    // Retry the request
                    return this.axiosInstance.request(error.config);
                }
                return Promise.reject(error);
            }
        );
    }

    async login(): Promise<void> {
        try {
            const response = await axios.post(`${this.config.baseURL}/Login`, {
                CompanyDB: this.config.companyDB,
                UserName: this.config.username,
                Password: this.config.password,
            }, {
                httpsAgent: new (require('https').Agent)({
                    rejectUnauthorized: false
                })
            });

            this.session = {
                sessionId: response.data.SessionId,
                sessionTimeout: response.data.SessionTimeout,
                lastActivity: new Date(),
            };

            // Set session cookie for subsequent requests
            this.axiosInstance.defaults.headers.common['Cookie'] =
                `B1SESSION=${this.session.sessionId}`;

            console.log('✓ SAP B1 login successful');
        } catch (error: any) {
            console.error('SAP B1 login failed:', error.message);
            throw new Error('Failed to connect to SAP B1');
        }
    }

    private async ensureSession(): Promise<void> {
        if (!this.session) {
            await this.login();
        } else {
            // Check if session is about to expire (5 minutes before timeout)
            const now = new Date();
            const sessionAge = (now.getTime() - this.session.lastActivity.getTime()) / 1000 / 60;

            if (sessionAge > (this.session.sessionTimeout - 5)) {
                await this.login();
            }
        }

        if (this.session) {
            this.session.lastActivity = new Date();
        }
    }

    async getItems(filter?: string): Promise<any[]> {
        const cacheKey = `items_${filter || 'all'}`;
        const cached = this.cache.get(cacheKey);

        if (cached) {
            return cached as any[];
        }

        await this.ensureSession();

        try {
            let url = '/Items?$select=ItemCode,ItemName,ItemsGroupCode,ItemPrices,InventoryUOM';

            if (filter) {
                url += `&$filter=${filter}`;
            } else {
                url += '&$filter=Frozen eq \'tNO\' and ItemType eq \'itItems\'';
            }

            const response = await this.axiosInstance.get(url);
            const items = response.data.value;

            this.cache.set(cacheKey, items);
            return items;
        } catch (error: any) {
            console.error('Error fetching items:', error.message);
            throw error;
        }
    }

    async getServiceItems(): Promise<any[]> {
        const cacheKey = 'service_items';
        const cached = this.cache.get(cacheKey);

        if (cached) {
            return cached as any[];
        }

        await this.ensureSession();

        try {
            const url = '/Items?$select=ItemCode,ItemName,ItemsGroupCode,ItemPrices' +
                       '&$filter=Frozen eq \'tNO\' and ItemType eq \'itService\'';

            const response = await this.axiosInstance.get(url);
            const items = response.data.value;

            this.cache.set(cacheKey, items);
            return items;
        } catch (error: any) {
            console.error('Error fetching service items:', error.message);
            throw error;
        }
    }

    async getProjects(): Promise<any[]> {
        const cacheKey = 'projects';
        const cached = this.cache.get(cacheKey);

        if (cached) {
            return cached as any[];
        }

        await this.ensureSession();

        try {
            const response = await this.axiosInstance.get(
                '/Projects?$select=Code,Name,Active&$filter=Active eq \'tYES\''
            );
            const projects = response.data.value;

            this.cache.set(cacheKey, projects);
            return projects;
        } catch (error: any) {
            console.error('Error fetching projects:', error.message);
            throw error;
        }
    }

    async getChartOfAccounts(): Promise<any[]> {
        const cacheKey = 'chart_of_accounts';
        const cached = this.cache.get(cacheKey);

        if (cached) {
            return cached as any[];
        }

        await this.ensureSession();

        try {
            const response = await this.axiosInstance.get(
                '/ChartOfAccounts?$select=Code,Name,ActiveAccount&$filter=ActiveAccount eq \'tYes\''
            );
            const accounts = response.data.value;

            this.cache.set(cacheKey, accounts);
            return accounts;
        } catch (error: any) {
            console.error('Error fetching chart of accounts:', error.message);
            throw error;
        }
    }

    async createPurchaseOrder(poData: any): Promise<any> {
        await this.ensureSession();

        try {
            const response = await this.axiosInstance.post('/PurchaseOrders', poData);
            return response.data;
        } catch (error: any) {
            console.error('Error creating purchase order:', error.response?.data || error.message);
            throw new Error(error.response?.data?.error?.message?.value || 'Failed to create PO in SAP B1');
        }
    }

    async getPurchaseOrder(docEntry: number): Promise<any> {
        await this.ensureSession();

        try {
            const response = await this.axiosInstance.get(`/PurchaseOrders(${docEntry})`);
            return response.data;
        } catch (error: any) {
            console.error('Error fetching purchase order:', error.message);
            throw error;
        }
    }

    async getBusinessPartners(cardType: string = 'cSupplier'): Promise<any[]> {
        const cacheKey = `bp_${cardType}`;
        const cached = this.cache.get(cacheKey);

        if (cached) {
            return cached as any[];
        }

        await this.ensureSession();

        try {
            const response = await this.axiosInstance.get(
                `/BusinessPartners?$select=CardCode,CardName,CardType&$filter=CardType eq '${cardType}' and Frozen eq 'tNO'`
            );
            const bps = response.data.value;

            this.cache.set(cacheKey, bps);
            return bps;
        } catch (error: any) {
            console.error('Error fetching business partners:', error.message);
            throw error;
        }
    }

    async getPurchaseOrdersByProject(projectCode: string, status: string = 'O'): Promise<any[]> {
        await this.ensureSession();

        try {
            const response = await this.axiosInstance.get(
                `/PurchaseOrders?$filter=ProjectCode eq '${projectCode}' and DocStatus eq '${status}'&$expand=DocumentLines`
            );
            return response.data.value;
        } catch (error: any) {
            console.error('Error fetching purchase orders by project:', error.message);
            return [];
        }
    }

    async getPurchaseInvoicesByProject(projectCode: string, status: string = 'O'): Promise<any[]> {
        await this.ensureSession();

        try {
            const response = await this.axiosInstance.get(
                `/PurchaseInvoices?$filter=ProjectCode eq '${projectCode}' and DocStatus eq '${status}'&$expand=DocumentLines`
            );
            return response.data.value;
        } catch (error: any) {
            console.error('Error fetching purchase invoices by project:', error.message);
            return [];
        }
    }

    clearCache(): void {
        this.cache.flushAll();
    }
}

// Export singleton instance
export default new SAPB1Service(sapb1Config);
