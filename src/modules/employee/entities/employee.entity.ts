import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class EmployeeEntity {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'Director' })
  role: string;

  @ApiProperty({ example: 'J.J.Morgan' })
  name: string;

  @ApiProperty({ example: 'stem.line@official.com' })
  email: string;

  @ApiProperty({
    description: 'Highest role (blocked owners must contact Support)',
  })
  isOwner: boolean;
}

export class EmployeeDetailsEntity extends EmployeeEntity {
  @ApiProperty()
  blocked: boolean;
}

export class VerifyPinResultEntity {
  @ApiProperty({ enum: ['success', 'invalid', 'blocked'] })
  status: 'success' | 'invalid' | 'blocked';

  @ApiPropertyOptional({ description: 'Only when status = invalid' })
  attemptsLeft?: number;
}
