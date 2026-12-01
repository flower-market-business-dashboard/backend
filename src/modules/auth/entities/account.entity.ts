import { ApiProperty } from '@nestjs/swagger';
import { EmployeeEntity } from '../../employee/entities/employee.entity';

export class AccountEntity {
  @ApiProperty({ example: 'forexample@gmail.com' })
  email: string;
}

export class MeEntity extends AccountEntity {
  @ApiProperty({ type: EmployeeEntity, nullable: true })
  activeEmployee: EmployeeEntity | null;
}
