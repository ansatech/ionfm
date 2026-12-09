import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Put, Query, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { UpsertSupplierDto } from './dto/upsert-supplier.dto';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthUser } from '../../common/types/auth-user.type';
import { SupplierRegisterService, type RegSupplier } from './supplier-register.service';
import { SuppliersService } from './suppliers.service';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('suppliers')
export class SuppliersController {
  constructor(
    private readonly suppliers: SuppliersService,
    private readonly reg: SupplierRegisterService,
  ) {}

  /* The suppliers pages: each supplier with its contacts, documents and catalogue. */
  @Get('register')
  register() {
    return this.reg.list();
  }

  @Get('register/:id')
  registerOne(@Param('id', ParseIntPipe) id: number) {
    return this.reg.one(id);
  }

  @Roles(UserRole.DIRECTOR, UserRole.OFFICE)
  @Post('register')
  add(@Body() body: RegSupplier, @CurrentUser() user: AuthUser) {
    return this.reg.create(body, user.name);
  }

  @Roles(UserRole.DIRECTOR, UserRole.OFFICE)
  @Put('register/:id')
  save(@Param('id', ParseIntPipe) id: number, @Body() body: RegSupplier, @CurrentUser() user: AuthUser) {
    return this.reg.save(id, body, user.name);
  }

  @Roles(UserRole.DIRECTOR, UserRole.OFFICE)
  @Delete('register/:id')
  removeRecord(@Param('id', ParseIntPipe) id: number) {
    return this.reg.remove(id);
  }

  @Get()
  list(@Query('q') q?: string) {
    return this.suppliers.list(q);
  }

  @Get(':id')
  get(@Param('id', ParseIntPipe) id: number) {
    return this.suppliers.get(id);
  }

  @Roles(UserRole.DIRECTOR, UserRole.OFFICE)
  @Post()
  create(@Body() dto: UpsertSupplierDto) {
    return this.suppliers.create(dto);
  }

  @Roles(UserRole.DIRECTOR, UserRole.OFFICE)
  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: Partial<UpsertSupplierDto>) {
    return this.suppliers.update(id, dto);
  }

  @Roles(UserRole.DIRECTOR, UserRole.OFFICE)
  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.suppliers.remove(id);
  }
}
