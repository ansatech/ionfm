import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { AuthUser } from '../../common/types/auth-user.type';
import { CreateFromJobDto, CreateInvoiceDto } from './dto/create-invoice.dto';
import { BulkChaseDto, ChaseInvoiceDto, CreateCreditNoteDto, UpdateInvoiceDto } from './dto/update-invoice.dto';
import { InvoicesService } from './invoices.service';

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.DIRECTOR, UserRole.OFFICE)
@Controller('invoices')
export class InvoicesController {
  constructor(private readonly invoices: InvoicesService) {}

  @Get()
  list(@Query('status') status?: string, @Query('q') q?: string) {
    return this.invoices.list(status, q);
  }

  @Get('credit-notes')
  listCreditNotes() {
    return this.invoices.listCreditNotes();
  }

  @Post('bulk-chase')
  bulkChase(@Body() dto: BulkChaseDto) {
    return this.invoices.bulkChase(dto);
  }

  @Post()
  create(@Body() dto: CreateInvoiceDto, @CurrentUser() user: AuthUser) {
    return this.invoices.create(dto, user.name);
  }

  @Post('from-job/:jobId')
  createFromJob(
    @Param('jobId', ParseIntPipe) jobId: number,
    @Body() dto: CreateFromJobDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.invoices.createFromJob(jobId, dto ?? {}, user.name);
  }

  @Post(':id/credit-notes')
  createCreditNote(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreateCreditNoteDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.invoices.createCreditNote(id, dto, user.name);
  }

  @Post(':id/chase')
  chase(@Param('id', ParseIntPipe) id: number, @Body() dto: ChaseInvoiceDto, @CurrentUser() user: AuthUser) {
    return this.invoices.chase(id, dto, user.name);
  }

  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateInvoiceDto, @CurrentUser() user: AuthUser) {
    return this.invoices.update(id, dto, user.name);
  }
}
