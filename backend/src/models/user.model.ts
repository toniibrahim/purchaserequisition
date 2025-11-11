export interface User {
    userid: number;
    username: string;
    email: string;
    fullname: string;
    department?: string;
    role: string;
    isactive: boolean;
    sapusercode?: string;
    createddate: Date;
    passwordhash: string;
}

export interface UserCreateInput {
    username: string;
    email: string;
    fullname: string;
    department?: string;
    role: string;
    password: string;
    sapusercode?: string;
}

export interface UserUpdateInput {
    email?: string;
    fullname?: string;
    department?: string;
    role?: string;
    isactive?: boolean;
    sapusercode?: string;
}

export interface UserLoginInput {
    username: string;
    password: string;
}

export interface UserLoginResponse {
    user: Omit<User, 'passwordhash'>;
    token: string;
    refreshToken?: string;
}

export type UserRole =
    | 'Initiator'
    | 'ProjectManager'
    | 'CostCenterManager'
    | 'OperationsManager'
    | 'FinanceManager'
    | 'GeneralManager'
    | 'ProcurementOfficer'
    | 'Admin'
    | 'Viewer';
