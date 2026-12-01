import { HttpException, HttpStatus } from '@nestjs/common';

/**
 * Machine-readable error codes. The frontend switches on `code`
 * (keep in sync with frontend/src/shared/api/types.ts).
 */
export type AppErrorCode =
  | 'ACCOUNT_NOT_FOUND'
  | 'INVALID_PASSWORD'
  | 'RESET_TOKEN_INVALID'
  | 'EMPLOYEE_NOT_FOUND'
  | 'EMPLOYEE_NOT_SELECTED'
  | 'UNAUTHORIZED'
  | 'GOOGLE_NOT_CONFIGURED'
  | 'VALIDATION_ERROR'
  | 'TOO_MANY_REQUESTS'
  | 'INTERNAL_ERROR';

export class AppException extends HttpException {
  constructor(status: HttpStatus, code: AppErrorCode, message: string) {
    super({ code, message }, status);
  }
}
