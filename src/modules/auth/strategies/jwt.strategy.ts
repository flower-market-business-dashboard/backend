import { HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import type { Request } from 'express';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AppException } from '../../../common/exceptions/app.exception';
import { PrismaService } from '../../../prisma/prisma.service';
import { ACCESS_TOKEN_COOKIE } from '../config/cookie.config';
import type { AuthUser } from '../interface/auth-user.interface';
import type { JwtPayload } from '../interface/jwt-payload.interface';

const fromCookie = (req: Request): string | null =>
  (req?.cookies as Record<string, string> | undefined)?.[ACCESS_TOKEN_COOKIE] ??
  null;

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    config: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([fromCookie]),
      secretOrKey: config.getOrThrow<string>('JWT_ACCESS_SECRET'),
      ignoreExpiration: false,
    });
  }

  /** Session is checked on every request so logout / password reset take effect immediately. */
  async validate(payload: JwtPayload): Promise<AuthUser> {
    const session = await this.prisma.session.findUnique({
      where: { id: payload.sid },
      include: { user: { select: { email: true } } },
    });

    if (
      !session ||
      session.userId !== payload.sub ||
      session.revokedAt ||
      session.expiresAt < new Date()
    ) {
      throw new AppException(
        HttpStatus.UNAUTHORIZED,
        'UNAUTHORIZED',
        'Session expired',
      );
    }

    return {
      userId: session.userId,
      email: session.user.email,
      sessionId: session.id,
      employeeId: session.employeeId,
    };
  }
}
