import {
  Body,
  Controller,
  Get,
  Header,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { AuthService } from './auth.service.js';
import { StudentLoginDto } from './dto/student-login.dto.js';
import { StaffLoginDto } from './dto/staff-login.dto.js';

function sessionToken(request: Request): string | undefined {
  const prefix = `${AuthService.cookieName}=`;
  const pair = request.headers.cookie
    ?.split(';')
    .map((value) => value.trim())
    .find((value) => value.startsWith(prefix));
  if (!pair) return undefined;
  try {
    return decodeURIComponent(pair.slice(prefix.length));
  } catch {
    return undefined;
  }
}

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('login/student')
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

  @Post('logout')
  @Header('Cache-Control', 'no-store')
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    await this.auth.logout(sessionToken(request));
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
  me(@Req() request: Request) {
    const token = sessionToken(request);
    if (!token) {
      throw new UnauthorizedException('Invalid session.');
    }
    return this.auth.authenticate(token).then((user) => ({ user }));
  }
}
