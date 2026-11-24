import {
  Controller,
  Post,
  Get,
  Body,
  UseGuards,
  Request,
  HttpCode,
  HttpStatus,
  Ip,
  NotFoundException,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { JwtAuthGuard } from './jwt-auth.guard';
import { LoginAttemptLimiter } from './login-attempt-limiter.service';
import { specialistLoginLimits } from './login-attempt-limits';
import type {
  LoginResponse,
  TherapistInfo,
  AuthenticatedRequest,
} from './types';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly loginAttemptLimiter: LoginAttemptLimiter,
  ) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Ip() clientIp: string,
    @Body() loginDto: LoginDto,
  ): Promise<LoginResponse> {
    return this.loginAttemptLimiter.limitedLogin(
      specialistLoginLimits(loginDto.email, clientIp),
      () => this.authService.login(loginDto.email, loginDto.password),
    );
  }

  @Get('profile')
  @UseGuards(JwtAuthGuard)
  async getProfile(
    @Request() req: AuthenticatedRequest,
  ): Promise<TherapistInfo> {
    const profile = await this.authService.getProfile(req.user.userId);

    if (!profile) {
      throw new NotFoundException('errors.auth.userNotFound');
    }

    return profile;
  }
}
