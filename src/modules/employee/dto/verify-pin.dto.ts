import { ApiProperty } from '@nestjs/swagger';
import { Matches } from 'class-validator';

export class VerifyPinDto {
  @ApiProperty({ example: '1234' })
  @Matches(/^\d{4}$/, { message: 'PIN must be 4 digits' })
  pin: string;
}
