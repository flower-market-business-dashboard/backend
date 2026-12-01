import {
  CanActivate,
  ExecutionContext,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { AppException } from '../../../common/exceptions/app.exception';
import type { AuthenticatedRequest } from '../../../utils/types';

/**
 * For business endpoints: requires an employee unlocked by PIN in this session.
 * Usage: @UseGuards(ActiveEmployeeGuard)
 */
@Injectable()
export class ActiveEmployeeGuard implements CanActivate {
  canActivate(context: ExecutionContext) {
    const { user } = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!user?.employeeId) {
      throw new AppException(
        HttpStatus.FORBIDDEN,
        'EMPLOYEE_NOT_SELECTED',
        'Choose an employee and enter the PIN first',
      );
    }
    return true;
  }
}
