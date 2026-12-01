import type { Request } from 'express';
import type { AuthUser } from '../modules/auth/interface/auth-user.interface';

export type AuthenticatedRequest = Request & { user: AuthUser };
