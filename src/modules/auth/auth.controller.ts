import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ApiCookieAuth,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { REFRESH_TOKEN_COOKIE } from './config/cookie.config';
import { getGoogleConfig } from './config/google.config';
import { CurrentUser } from './decorators/current-user.decorator';
import { Public } from './decorators/public.decorator';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { LoginDto } from './dto/login.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { AccountEntity, MeEntity } from './entities/account.entity';
import { GoogleOAuthGuard } from './guards/google-oauth.guard';
import type { AuthUser } from './interface/auth-user.interface';
import type { GoogleProfile } from './interface/google-profile.interface';
import { SessionService } from './session.service';

const STRICT_LIMIT = { default: { limit: 10, ttl: 60_000 } };

const refreshCookie = (req: Request) =>
  (req.cookies as Record<string, string> | undefined)?.[REFRESH_TOKEN_COOKIE];

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionService,
    private readonly config: ConfigService,
  ) {}

  @Public()
  @Throttle(STRICT_LIMIT)
  @Post('login')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Log in with email + password (sets httpOnly cookies)',
  })
  @ApiOkResponse({ type: AccountEntity })
  async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AccountEntity> {
    const { user, tokens } = await this.auth.login(
      dto,
      req.headers['user-agent'],
    );
    this.sessions.setCookies(res, tokens);
    return { email: user.email };
  }

  @Public()
  @Post('refresh')
  @HttpCode(204)
  @ApiOperation({ summary: 'Rotate refresh token, issue a new access token' })
  @ApiNoContentResponse()
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    try {
      this.sessions.setCookies(
        res,
        await this.sessions.rotate(refreshCookie(req)),
      );
    } catch (error) {
      this.sessions.clearCookies(res);
      throw error;
    }
  }

  @Public()
  @Post('logout')
  @HttpCode(204)
  @ApiNoContentResponse()
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const sessionId = this.sessions.sessionIdFromRefreshToken(
      refreshCookie(req),
    );
    if (sessionId) await this.sessions.revoke(sessionId);
    this.sessions.clearCookies(res);
  }

  @Get('me')
  @ApiCookieAuth()
  @ApiOkResponse({ type: MeEntity })
  me(@CurrentUser() user: AuthUser): Promise<MeEntity> {
    return this.auth.me(user);
  }

  @Public()
  @Get('google/status')
  @ApiOperation({
    summary:
      'Is Google sign-in configured? (lets the UI avoid a dead redirect)',
  })
  @ApiOkResponse({ schema: { properties: { enabled: { type: 'boolean' } } } })
  googleStatus() {
    return { enabled: getGoogleConfig(this.config).enabled };
  }

  @Public()
  @UseGuards(GoogleOAuthGuard)
  @Get('google')
  @ApiOperation({ summary: 'Redirects to Google (sign in / sign up)' })
  google() {
    // GoogleOAuthGuard redirects to Google
  }

  @Public()
  @UseGuards(GoogleOAuthGuard)
  @Get('google/callback')
  @ApiOperation({
    summary:
      'Google redirects back here; sets cookies and redirects to the app',
  })
  async googleCallback(@Req() req: Request, @Res() res: Response) {
    const frontendUrl = this.config.getOrThrow<string>('FRONTEND_URL');
    const profile = req.user as GoogleProfile | null;

    if (!profile) return res.redirect(`${frontendUrl}/login?error=google`);
    try {
      const { tokens } = await this.auth.loginWithGoogle(
        profile,
        req.headers['user-agent'],
      );
      this.sessions.setCookies(res, tokens);
      return res.redirect(`${frontendUrl}/select-role`);
    } catch {
      return res.redirect(`${frontendUrl}/login?error=google`);
    }
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('password/forgot')
  @HttpCode(204)
  @ApiOperation({
    summary: 'Email a reset link (always 204, does not reveal if email exists)',
  })
  @ApiNoContentResponse()
  async forgotPassword(@Body() dto: ForgotPasswordDto) {
    await this.auth.forgotPassword(dto.email);
  }

  @Public()
  @Throttle(STRICT_LIMIT)
  @Post('password/reset')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Set a new password using the token from the email',
  })
  @ApiOkResponse({ type: AccountEntity })
  resetPassword(@Body() dto: ResetPasswordDto): Promise<AccountEntity> {
    return this.auth.resetPassword(dto);
  }
}
