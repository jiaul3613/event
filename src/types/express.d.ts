export type UserRole = 'attendee' | 'organizer';

export interface JwtPayloadUser {
  id: number;
  role: UserRole;
}

declare global {
  namespace Express {
    interface Request {
      user?: JwtPayloadUser;
    }
  }
}

export interface AuthUser {
  id: number;
  email?: string;
  role?: string;
}