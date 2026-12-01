import { ApiProperty } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export const PASSWORD_RULES_MESSAGE =
  '6 characters minimum, at least 1 uppercase letter and 1 number';

export class ResetPasswordDto {
  @ApiProperty({ description: 'Token from the email link' })
  @IsString()
  @IsNotEmpty()
  token: string;

  @ApiProperty({ example: 'Newpass1', description: PASSWORD_RULES_MESSAGE })
  @IsString()
  @MinLength(6, { message: PASSWORD_RULES_MESSAGE })
  @MaxLength(128)
  @Matches(/[A-Z]/, { message: PASSWORD_RULES_MESSAGE })
  @Matches(/\d/, { message: PASSWORD_RULES_MESSAGE })
  password: string;
}
