import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { AuthUser } from '../../common/types/auth-user.type';
import { AdjustStockDto, CreateStockItemDto } from './dto/stock.dto';
import { StockService } from './stock.service';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('stock')
export class StockController {
  constructor(private readonly stock: StockService) {}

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
