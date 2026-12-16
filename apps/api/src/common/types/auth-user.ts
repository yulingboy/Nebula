export interface AuthUser {
  id: string;
  name: string;
  email: string;
  image?: string | null;
  createdAt: Date;
  sessionId: string;
  permissions?: string[];
}
