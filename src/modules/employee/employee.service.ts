import { HttpStatus, Injectable } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { AppException } from '../../common/exceptions/app.exception';
import type { Employee } from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  OWNER_ROLE,
  PIN_MAX_ATTEMPTS,
  ROLE_LABELS,
} from './employee.constants';
import type {
  EmployeeDetailsEntity,
  EmployeeEntity,
  VerifyPinResultEntity,
} from './entities/employee.entity';

const toEntity = (e: Employee): EmployeeEntity => ({
  id: e.id,
  role: ROLE_LABELS[e.role],
  name: e.name,
  email: e.email,
  isOwner: e.role === OWNER_ROLE,
});

@Injectable()
export class EmployeeService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string): Promise<EmployeeEntity[]> {
    const employees = await this.prisma.employee.findMany({
      where: { userId },
      orderBy: [{ role: 'asc' }, { createdAt: 'asc' }],
    });
    return employees.map(toEntity);
  }

  private async getOwned(userId: string, id: string) {
    const employee = await this.prisma.employee.findFirst({
      where: { id, userId },
    });
    if (!employee) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'EMPLOYEE_NOT_FOUND',
        'Employee not found',
      );
    }
    return employee;
  }

  async findForUser(
    userId: string,
    id: string,
  ): Promise<EmployeeDetailsEntity> {
    const employee = await this.getOwned(userId, id);
    return { ...toEntity(employee), blocked: Boolean(employee.blockedAt) };
  }

  /**
   * Correct PIN -> employee becomes active in this session.
   * 5 wrong PINs in a row -> employee is blocked (stays blocked until unblocked).
   */
  async verifyPin(params: {
    userId: string;
    sessionId: string;
    employeeId: string;
    pin: string;
  }): Promise<VerifyPinResultEntity> {
    const employee = await this.getOwned(params.userId, params.employeeId);
    if (employee.blockedAt) return { status: 'blocked' };

    if (await bcrypt.compare(params.pin, employee.pinHash)) {
      await this.prisma.$transaction([
        this.prisma.employee.update({
          where: { id: employee.id },
          data: { failedPinAttempts: 0 },
        }),
        this.prisma.session.update({
          where: { id: params.sessionId },
          data: { employeeId: employee.id },
        }),
      ]);
      return { status: 'success' };
    }

    // atomic increment — parallel requests can't bypass the limit
    const { failedPinAttempts } = await this.prisma.employee.update({
      where: { id: employee.id },
      data: { failedPinAttempts: { increment: 1 } },
      select: { failedPinAttempts: true },
    });

    if (failedPinAttempts >= PIN_MAX_ATTEMPTS) {
      await this.prisma.employee.update({
        where: { id: employee.id },
        data: { blockedAt: new Date() },
      });
      return { status: 'blocked' };
    }
    return {
      status: 'invalid',
      attemptsLeft: PIN_MAX_ATTEMPTS - failedPinAttempts,
    };
  }

  /** Back to the role picker (session stays logged in). */
  async lock(sessionId: string) {
    await this.prisma.session.update({
      where: { id: sessionId },
      data: { employeeId: null },
    });
  }
}
