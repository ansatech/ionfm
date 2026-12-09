import { Module } from '@nestjs/common';
import { SuppliersController } from './suppliers.controller';
import { SuppliersRepository } from './suppliers.repository';
import { SupplierRegisterService } from './supplier-register.service';
import { SuppliersService } from './suppliers.service';

@Module({
  controllers: [SuppliersController],
  providers: [SuppliersRepository, SuppliersService, SupplierRegisterService],
})
export class SuppliersModule {}
