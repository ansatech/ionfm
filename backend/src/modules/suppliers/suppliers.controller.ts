import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { UpsertSupplierDto } from './dto/upsert-supplier.dto';
import { SuppliersService } from './suppliers.service';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('suppliers')
export class SuppliersController {
  constructor(private readonly suppliers: SuppliersService) {}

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
