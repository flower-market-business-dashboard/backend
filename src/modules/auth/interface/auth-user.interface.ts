/** What JwtStrategy puts into `req.user`. */
export interface AuthUser {
  userId: string;
  email: string;
  sessionId: string;
  /** Employee unlocked by PIN in this session (null = on the role picker). */
  employeeId: string | null;
}
