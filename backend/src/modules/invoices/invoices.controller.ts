import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { AuthUser } from '../../common/types/auth-user.type';
import { CreateInvoiceDto } from './dto/create-invoice.dto';
import {
  ChaseDto,
  DraftInvoiceDto,
  InvoiceEmailDto,
  MarkSentDto,
  PaymentDto,
  RaiseCreditNoteDto,
  SendInvoiceDto,
  StatementDto,
} from './dto/invoice-actions.dto';
import { InvoicesService } from './invoices.service';

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.DIRECTOR, UserRole.OFFICE)
@Controller('invoices')
export class InvoicesController {
  constructor(private readonly invoices: InvoicesService) {}

  @Get()
  list() {
    return this.invoices.list();
  }

  @Get('credit-notes')
  listCreditNotes() {
    return this.invoices.listCreditNotes();
  }

  @Post()
  create(@Body() dto: CreateInvoiceDto, @CurrentUser() user: AuthUser) {
    return this.invoices.create(dto, user.name);
  }

  /** Create invoice on a job's costs: the draft, new or already started. */
  @Post('from-job/:jobId')
  createFromJob(@Param('jobId', ParseIntPipe) jobId: number, @CurrentUser() user: AuthUser) {
    return this.invoices.createFromJob(jobId, user.name);
  }

  /** One reminder email for one client's invoices. */
  @Post('chase')
  chase(@Body() dto: ChaseDto, @CurrentUser() user: AuthUser) {
    return this.invoices.chase(dto, user);
  }

  @Post('statement')
  statement(@Body() dto: StatementDto, @CurrentUser() user: AuthUser) {
    return this.invoices.statement(dto, user);
  }

  @Patch(':id')
  updateDraft(@Param('id', ParseIntPipe) id: number, @Body() dto: DraftInvoiceDto, @CurrentUser() user: AuthUser) {
    return this.invoices.updateDraft(id, dto, user.name);
  }

  @Post(':id/send')
  send(@Param('id', ParseIntPipe) id: number, @Body() dto: SendInvoiceDto, @CurrentUser() user: AuthUser) {
    return this.invoices.send(id, dto, user);
  }

  @Post(':id/mark-sent')
  markSent(@Param('id', ParseIntPipe) id: number, @Body() dto: MarkSentDto, @CurrentUser() user: AuthUser) {
    return this.invoices.markSent(id, dto, user.name);
  }

  @Post(':id/resend')
  resend(@Param('id', ParseIntPipe) id: number, @Body() dto: InvoiceEmailDto, @CurrentUser() user: AuthUser) {
    return this.invoices.resend(id, dto.email, user);
  }

  @Post(':id/payments')
  addPayment(@Param('id', ParseIntPipe) id: number, @Body() dto: PaymentDto, @CurrentUser() user: AuthUser) {
    return this.invoices.addPayment(id, dto, user.name);
  }

  @Delete(':id/payments/:paymentId')
  removePayment(
    @Param('id', ParseIntPipe) id: number,
    @Param('paymentId', ParseIntPipe) paymentId: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.invoices.removePayment(id, paymentId, user.name);
  }

  @Post(':id/unpaid')
  markUnpaid(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.invoices.markUnpaid(id, user.name);
  }

  @Post(':id/credit-notes')
  raiseCreditNote(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RaiseCreditNoteDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.invoices.raiseCreditNote(id, dto, user.name);
  }

  @Post(':id/credit-notes/:creditNoteId/email')
  emailCreditNote(
    @Param('id', ParseIntPipe) id: number,
    @Param('creditNoteId', ParseIntPipe) creditNoteId: number,
    @Body() dto: InvoiceEmailDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.invoices.emailCreditNote(id, creditNoteId, dto.email, user);
  }
}
