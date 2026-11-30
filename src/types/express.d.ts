<<<<<<< HEAD
export type UserRole = 'attendee' | 'organizer';

export interface JwtPayloadUser {
  id: number;
  role: UserRole;
}
=======
import "express";
import { JwtPayload } from "jsonwebtoken";
>>>>>>> a99466f640d76265f81baf2b22f5ad137197e0ae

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