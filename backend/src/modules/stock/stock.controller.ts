import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { AuthUser } from '../../common/types/auth-user.type';
import { AdjustStockDto, CreateStockItemDto } from './dto/stock.dto';
import { StockService } from './stock.service';
import { VanStockService, type VanAddBody, type VanCountBody, type VanMoveBody } from './van-stock.service';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('stock')
export class StockController {
  constructor(
    private readonly stock: StockService,
    private readonly van: VanStockService,
  ) {}

  /* Van stock, on each engineer's page. */
  @Get('vans')
  vans() {
    return this.van.vans();
  }

  @Roles(UserRole.DIRECTOR, UserRole.OFFICE)
  @Post('vans/:code')
  addToVan(@Param('code') code: string, @Body() body: VanAddBody, @CurrentUser() user: AuthUser) {
    return this.van.add(code, body, user.name);
  }

  @Roles(UserRole.DIRECTOR, UserRole.OFFICE)
  @Post(':id/move')
  move(@Param('id', ParseIntPipe) id: number, @Body() body: VanMoveBody, @CurrentUser() user: AuthUser) {
    return this.van.move(id, body, user.name);
  }

  @Roles(UserRole.DIRECTOR, UserRole.OFFICE)
  @Post(':id/count')
  count(@Param('id', ParseIntPipe) id: number, @Body() body: VanCountBody, @CurrentUser() user: AuthUser) {
    return this.van.count(id, body, user.name);
  }

  @Roles(UserRole.DIRECTOR, UserRole.OFFICE)
  @Post(':id/remove')
  removeFromVan(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { reason?: string },
    @CurrentUser() user: AuthUser,
  ) {
    return this.van.remove(id, body?.reason, user.name);
  }

  @Get()
  list(@Query('q') q?: string, @Query('engineerId') engineerId?: string) {
    return this.stock.list(q, engineerId);
  }

  @Roles(UserRole.DIRECTOR, UserRole.OFFICE)
  @Post()
  create(@Body() dto: CreateStockItemDto) {
    return this.stock.create(dto);
  }

  @Roles(UserRole.DIRECTOR, UserRole.OFFICE)
  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: Partial<CreateStockItemDto>) {
    return this.stock.update(id, dto);
  }

  @Post(':id/adjust')
  adjust(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AdjustStockDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.stock.adjust(id, dto, user.name);
  }
}
