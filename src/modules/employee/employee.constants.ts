import { EmployeeRole } from '../../generated/prisma/client';

export const PIN_MAX_ATTEMPTS = 5;

export const ROLE_LABELS: Record<EmployeeRole, string> = {
  [EmployeeRole.DIRECTOR]: 'Director',
  [EmployeeRole.SALES_MANAGER]: 'Sales Manager',
  [EmployeeRole.PURCHASER]: 'Purchaser',
};

/** Highest role: when blocked, they contact Support (nobody above them can unblock). */
export const OWNER_ROLE = EmployeeRole.DIRECTOR;
