export interface JwtPayload {
  /** User id */
  sub: string;
  /** Session id */
  sid: string;
}
