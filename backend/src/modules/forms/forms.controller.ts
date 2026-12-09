import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { UserRole } from '@prisma/client';
import { Roles } from '../../common/decorators/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { AuthUser } from '../../common/types/auth-user.type';
import { CreateFormDto } from './dto/create-form.dto';
import { FormsService } from './forms.service';

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.DIRECTOR, UserRole.OFFICE)
@Controller('forms')
export class FormsController {
  constructor(private readonly forms: FormsService) {}

  @Roles(UserRole.DIRECTOR, UserRole.OFFICE, UserRole.ENGINEER, UserRole.SUBCONTRACTOR)
  @Get()
  list(@Query('q') q?: string) {
    return this.forms.list(q);
  }

  @Post()
  create(@Body() dto: CreateFormDto, @CurrentUser() user: AuthUser) {
    return this.forms.create(dto, user.name);
  }

  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() body: { status?: string; notes?: string }) {
    return this.forms.update(id, body);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.forms.remove(id);
  }
}
