import { Module } from '@nestjs/common';
import { StockController } from './stock.controller';
import { StockRepository } from './stock.repository';
import { StockService } from './stock.service';
import { VanStockService } from './van-stock.service';

@Module({
  controllers: [StockController],
  providers: [StockRepository, StockService, VanStockService],
})
export class StockModule {}
