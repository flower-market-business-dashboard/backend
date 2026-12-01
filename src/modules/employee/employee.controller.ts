import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthUser } from '../auth/interface/auth-user.interface';
import { VerifyPinDto } from './dto/verify-pin.dto';
import { EmployeeService } from './employee.service';
import {
  EmployeeDetailsEntity,
  EmployeeEntity,
  VerifyPinResultEntity,
} from './entities/employee.entity';

@ApiTags('employees')
@ApiCookieAuth()
@Controller('employees')
export class EmployeeController {
  constructor(private readonly employees: EmployeeService) {}

  @Get()
  @ApiOperation({
    summary: 'Employees of the logged-in account ("Choose" screen)',
  })
  @ApiOkResponse({ type: [EmployeeEntity] })
  list(@CurrentUser() user: AuthUser) {
    return this.employees.list(user.userId);
  }

  @Post('lock')
  @HttpCode(204)
  @ApiOperation({
    summary: 'Lock the active employee (back to the role picker)',
  })
  @ApiNoContentResponse()
  lock(@CurrentUser() user: AuthUser) {
    return this.employees.lock(user.sessionId);
  }

  @Get(':id')
  @ApiOkResponse({ type: EmployeeDetailsEntity })
  findOne(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.employees.findForUser(user.userId, id);
  }

  @Post(':id/verify-pin')
  @HttpCode(200)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ApiOperation({
    summary:
      'Check the PIN; on success the employee becomes active in this session',
  })
  @ApiOkResponse({ type: VerifyPinResultEntity })
  verifyPin(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: VerifyPinDto,
  ) {
    return this.employees.verifyPin({
      userId: user.userId,
      sessionId: user.sessionId,
      employeeId: id,
      pin: dto.pin,
    });
  }
}
