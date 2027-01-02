import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { Public } from './auth.decorators.js';
import type { AuthenticatedRequest } from './auth.guards.js';
import { AuthService } from './auth.service.js';
import { sessionTokenFromRequest } from './session-cookie.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';
import { StudentLoginDto } from './dto/student-login.dto.js';
import { StaffLoginDto } from './dto/staff-login.dto.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('login/student')
  @Public()
  @Header('Cache-Control', 'no-store')
  async loginStudent(
    @Body() input: StudentLoginDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.auth.loginStudent(
      input.institutionCode,
      input.username,
      input.password,
    );
    response.cookie(
      AuthService.cookieName,
      result.token,
      this.auth.cookieOptions(),
    );
    return { user: result.identity };
  }

  @Post('login/staff')
  @Public()
  @Header('Cache-Control', 'no-store')
  async loginStaff(
    @Body() input: StaffLoginDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.auth.loginStaff(input.email, input.password);
    response.cookie(
      AuthService.cookieName,
      result.token,
      this.auth.cookieOptions(),
    );
    return { user: result.identity };
  }

  @Post('password')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Header('Cache-Control', 'no-store')
  async changePassword(
    @Req() request: AuthenticatedRequest,
    @Body() input: ChangePasswordDto,
  ): Promise<void> {
    const user = request.user;
    if (!user) throw new UnauthorizedException('Invalid session.');
    await this.auth.changePassword(
      user.id,
      user.email,
      input.currentPassword,
      input.newPassword,
      sessionTokenFromRequest(request),
    );
  }

  @Post('logout')
  @Public()
  @Header('Cache-Control', 'no-store')
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    await this.auth.logout(sessionTokenFromRequest(request));
    response.clearCookie(AuthService.cookieName, {
      httpOnly: true,
      sameSite: 'strict',
      secure: process.env['NODE_ENV'] === 'production',
      path: '/',
    });
    return { success: true };
  }

  @Get('me')
  @Header('Cache-Control', 'no-store')
  me(@Req() request: AuthenticatedRequest) {
    return { user: request.user };
  }
}
