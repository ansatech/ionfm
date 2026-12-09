import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Put, Query, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { AuthUser } from '../../common/types/auth-user.type';
import {
  CreateSupplierInvoiceDto,
  ReceivePoDto,
  UpdatePoDto,
  UpdateSupplierInvoiceDto,
} from './dto/update-po.dto';
import { PoRegisterService, type RegInv, type RegPo } from './po-register.service';
import { PurchaseOrdersService } from './purchase-orders.service';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('purchase-orders')
export class PurchaseOrdersController {
  constructor(
    private readonly pos: PurchaseOrdersService,
    private readonly reg: PoRegisterService,
  ) {}

  /* The purchase orders pages: orders, supplier invoices and open jobs in the page's shape. */
  @Get('register')
  register() {
    return this.reg.register();
  }

  @Get('register/:no')
  registerPo(@Param('no') no: string) {
    return this.reg.poByNumber(no);
  }

  @Roles(UserRole.DIRECTOR, UserRole.OFFICE)
  @Post('register')
  raise(@Body() body: RegPo, @CurrentUser() user: AuthUser) {
    return this.reg.create(body, user.name);
  }

  @Roles(UserRole.DIRECTOR, UserRole.OFFICE)
  @Put('register/:no')
  save(@Param('no') no: string, @Body() body: RegPo, @CurrentUser() user: AuthUser) {
    return this.reg.save(no, body, user.name);
  }

  @Roles(UserRole.DIRECTOR, UserRole.OFFICE)
  @Post('register-invoices')
  logInvoice(@Body() body: RegInv) {
    return this.reg.createInvoice(body);
  }

  @Roles(UserRole.DIRECTOR, UserRole.OFFICE)
  @Put('register-invoices/:id')
  saveInvoice(@Param('id', ParseIntPipe) id: number, @Body() body: RegInv) {
    return this.reg.saveInvoice(id, body);
  }

  @Roles(UserRole.DIRECTOR, UserRole.OFFICE)
  @Delete('register-invoices/:id')
  deleteInvoice(@Param('id', ParseIntPipe) id: number) {
    return this.reg.deleteInvoice(id);
  }

  @Get()
  list(
    @Query('status') status?: string,
    @Query('q') q?: string,
    @Query('jobId') jobId?: string,
  ) {
    return this.pos.list({ status, q, jobId });
  }

  @Get('supplier-invoices')
  listSupplierInvoices(@Query('status') status?: string, @Query('supplier') supplier?: string) {
    return this.pos.listSupplierInvoices(status, supplier);
  }

  @Roles(UserRole.DIRECTOR, UserRole.OFFICE)
  @Post('supplier-invoices')
  createSupplierInvoice(@Body() dto: CreateSupplierInvoiceDto) {
    return this.pos.createSupplierInvoice(dto);
  }

  @Roles(UserRole.DIRECTOR, UserRole.OFFICE)
  @Patch('supplier-invoices/:invId')
  updateSupplierInvoice(
    @Param('invId', ParseIntPipe) invId: number,
    @Body() dto: UpdateSupplierInvoiceDto,
  ) {
    return this.pos.updateSupplierInvoice(invId, dto);
  }

  @Post(':id/receive')
  receive(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ReceivePoDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.pos.receive(id, dto, user.name);
  }

  @Roles(UserRole.DIRECTOR, UserRole.OFFICE)
  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdatePoDto, @CurrentUser() user: AuthUser) {
    return this.pos.update(id, dto, user.name);
  }

  @Roles(UserRole.DIRECTOR, UserRole.OFFICE)
  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.pos.remove(id);
  }
}
