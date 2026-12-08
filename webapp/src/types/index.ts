export interface AuthUser {
  id: number;
  email: string;
  name: string;
  role: string;
  initials: string;
  avatarColor?: string;
  engineerId?: number | null;
}

export interface LoginResponse {
  access_token: string;
  sessionId: string;
  user: AuthUser;
}

export interface BackendBootstrapPayload {
  clients: any[];
  sites: any[];
  engineers: any[];
  assets: any[];
  jobs: any[];
  visits: any[];
  quotes: any[];
  invoices: any[];
  purchaseOrders: any[];
  stock: any[];
  suppliers: any[];
  forms: any[];
  pings: any[];
  inbox: any[];
}
