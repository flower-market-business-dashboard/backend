import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import { AppException } from '../../common/exceptions/app.exception';
import { PrismaService } from '../../prisma/prisma.service';
import { generateToken, sha256 } from '../../utils/hash.utils';
import { EmployeeService } from '../employee/employee.service';
import { MailService } from '../mail/mail.service';
import { UserService } from '../user/user.service';
import type { LoginDto } from './dto/login.dto';
import type { ResetPasswordDto } from './dto/reset-password.dto';
import type { MeEntity } from './entities/account.entity';
import type { AuthUser } from './interface/auth-user.interface';
import type { GoogleProfile } from './interface/google-profile.interface';
import { SessionService } from './session.service';

const RESET_TOKEN_TTL_MS = 60 * 60 * 1000; // 1 hour
const BCRYPT_ROUNDS = 12;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly users: UserService,
    private readonly employees: EmployeeService,
    private readonly sessions: SessionService,
    private readonly mail: MailService,
  ) {}

  async login(dto: LoginDto, userAgent?: string) {
    const user = await this.users.findByEmail(dto.email);
    if (!user) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'ACCOUNT_NOT_FOUND',
        "We couldn't find an account with this email",
      );
    }
    // Google-only accounts have no password yet -> same answer as a wrong password.
    const valid =
      user.passwordHash &&
      (await bcrypt.compare(dto.password, user.passwordHash));
    if (!valid) {
      throw new AppException(
        HttpStatus.UNAUTHORIZED,
        'INVALID_PASSWORD',
        'Incorrect password',
      );
    }
    const tokens = await this.sessions.create(user.id, userAgent);
    return { user, tokens };
  }

  /** Sign in or sign up with Google (find-or-create). */
  async loginWithGoogle(profile: GoogleProfile, userAgent?: string) {
    let user = await this.users.findByGoogleId(profile.googleId);

    if (!user) {
      if (!profile.email || !profile.emailVerified) {
        throw new Error('Google account has no verified email');
      }
      const existing = await this.users.findByEmail(profile.email);
      user = existing
        ? // Link Google to the existing email/password account (email is verified by Google).
          await this.users.linkGoogle(existing.id, profile.googleId)
        : await this.users.createFromGoogle(profile.email, profile.googleId);
    }

    const tokens = await this.sessions.create(user.id, userAgent);
    return { user, tokens };
  }

  async me(authUser: AuthUser): Promise<MeEntity> {
    const activeEmployee = authUser.employeeId
      ? await this.employees
          .findForUser(authUser.userId, authUser.employeeId)
          .catch(() => null)
      : null;
    return { email: authUser.email, activeEmployee };
  }

  /** Always succeeds from the client's point of view (doesn't reveal which emails exist). */
  async forgotPassword(email: string) {
    const user = await this.users.findByEmail(email);
    if (!user) return;

    const token = generateToken();
    await this.prisma.$transaction([
      // only the latest link works
      this.prisma.passwordResetToken.updateMany({
        where: { userId: user.id, usedAt: null },
        data: { usedAt: new Date() },
      }),
      this.prisma.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash: sha256(token),
          expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS),
        },
      }),
    ]);

    const link = `${this.config.getOrThrow<string>('FRONTEND_URL')}/reset-password?token=${token}`;
    await this.mail
      .sendPasswordReset(user.email, link)
      .catch((error: unknown) => {
        this.logger.error(
          `Failed to send reset email to ${user.email}`,
          error as Error,
        );
      });
  }

  async resetPassword(dto: ResetPasswordDto) {
    const record = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash: sha256(dto.token) },
      include: { user: true },
    });
    if (!record || record.usedAt || record.expiresAt < new Date()) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'RESET_TOKEN_INVALID',
        'This password reset link is invalid or has expired',
      );
    }

    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: record.userId },
        data: { passwordHash },
      }),
      this.prisma.passwordResetToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      }),
    ]);
    // Log out everywhere after a password change.
    await this.sessions.revokeAllForUser(record.userId);

    return { email: record.user.email };
  }
}
