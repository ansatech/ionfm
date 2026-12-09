import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { AuthUser } from '../../common/types/auth-user.type';
import { CreateAbsenceDto } from './dto/create-absence.dto';
import { CreateEngineerDto } from './dto/create-engineer.dto';
import { CreateSubInvoiceDto, UpdateSubInvoiceDto } from './dto/sub-invoice.dto';
import { UpdateEngineerDto } from './dto/update-engineer.dto';
import { EngineersService } from './engineers.service';

/** Staff and subcontractors. Anyone signed in can read (private fields are left out for engineers); only directors and office can change them. */
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('engineers')
export class EngineersController {
  constructor(private readonly engineers: EngineersService) {}

  @Get()
  list(@Query('subcontractors') subcontractors: string | undefined, @CurrentUser() user: AuthUser) {
    return this.engineers.list(subcontractors, user);
  }

  @Get(':id')
  get(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.engineers.get(id, user);
  }

  @Roles(UserRole.DIRECTOR, UserRole.OFFICE)
  @Post()
  create(@Body() dto: CreateEngineerDto) {
    return this.engineers.create(dto);
  }

  @Roles(UserRole.DIRECTOR, UserRole.OFFICE)
  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateEngineerDto) {
    return this.engineers.update(id, dto);
  }

  @Roles(UserRole.DIRECTOR, UserRole.OFFICE)
  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.engineers.remove(id);
  }

  @Roles(UserRole.DIRECTOR, UserRole.OFFICE)
  @Post(':id/absences')
  addAbsence(@Param('id', ParseIntPipe) id: number, @Body() dto: CreateAbsenceDto) {
    return this.engineers.addAbsence(id, dto);
  }

  @Roles(UserRole.DIRECTOR, UserRole.OFFICE)
  @Delete(':id/absences/:absenceId')
  removeAbsence(
    @Param('id', ParseIntPipe) id: number,
    @Param('absenceId', ParseIntPipe) absenceId: number,
  ) {
    return this.engineers.removeAbsence(id, absenceId);
  }

  @Roles(UserRole.DIRECTOR, UserRole.OFFICE)
  @Post(':id/invoices')
  addInvoice(@Param('id', ParseIntPipe) id: number, @Body() dto: CreateSubInvoiceDto) {
    return this.engineers.addSubInvoice(id, dto);
  }

  @Roles(UserRole.DIRECTOR, UserRole.OFFICE)
  @Patch(':id/invoices/:invId')
  updateInvoice(
    @Param('id', ParseIntPipe) id: number,
    @Param('invId', ParseIntPipe) invId: number,
    @Body() dto: UpdateSubInvoiceDto,
  ) {
    return this.engineers.updateSubInvoice(id, invId, dto);
  }
}
