export interface CompiwerUser {
  id: string;
  name: string;
  email: string;
  avatar: string;
  created_at?: number;
}

export interface CompiwerIdentity {
  provider: string;
  email: string;
  username: string;
}

export interface CompiwerDevice {
  id: string;
  name: string;
  platform: string;
  created_at: number;
  last_seen: number;
  current?: boolean;
}

export interface PendingLogin {
  loginId: string;
  url: string;
  provider: string;
  link: boolean;
  interval: number;
  expiresAt: number;
}

export interface AuthStatusResponse {
  reachable: boolean;
  providers: string[];
  accountsUrl: string;
  signedIn: boolean;
  user: CompiwerUser | null;
  identities: CompiwerIdentity[];
  devices: CompiwerDevice[];
  pendingLogin: PendingLogin | null;
}
