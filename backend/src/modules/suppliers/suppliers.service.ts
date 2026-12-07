import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { UpsertSupplierDto } from './dto/upsert-supplier.dto';
import { SuppliersRepository } from './suppliers.repository';

@Injectable()
export class SuppliersService {
  constructor(private readonly repo: SuppliersRepository) {}

  list(q?: string) {
    return this.repo.findAll(q);
  }

  get(id: number) {
    return this.repo.findById(id);
  }

  create(dto: UpsertSupplierDto) {
    return this.repo.create({
      name: dto.name.trim(),
      accountCode: dto.accountCode?.trim() || null,
      category: dto.category?.trim() || null,
      contactName: dto.contactName?.trim() || null,
      email: dto.email?.trim() || null,
      phone: dto.phone?.trim() || null,
      website: dto.website?.trim() || null,
      vatNumber: dto.vatNumber?.trim() || null,
      companyNumber: dto.companyNumber?.trim() || null,
      paymentTerms: dto.paymentTerms?.trim() || '30 days',
      creditLimit: dto.creditLimit ?? 5000,
      ...(dto.catalogueJson !== undefined
        ? { catalogueJson: dto.catalogueJson as Prisma.InputJsonValue }
        : {}),
      notes: dto.notes?.trim() || null,
    });
  }

  update(id: number, dto: Partial<UpsertSupplierDto>) {
    return this.repo.update(id, {
      ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
      ...(dto.accountCode !== undefined ? { accountCode: dto.accountCode?.trim() || null } : {}),
      ...(dto.category !== undefined ? { category: dto.category?.trim() || null } : {}),
      ...(dto.contactName !== undefined ? { contactName: dto.contactName?.trim() || null } : {}),
      ...(dto.email !== undefined ? { email: dto.email?.trim() || null } : {}),
      ...(dto.phone !== undefined ? { phone: dto.phone?.trim() || null } : {}),
      ...(dto.website !== undefined ? { website: dto.website?.trim() || null } : {}),
      ...(dto.vatNumber !== undefined ? { vatNumber: dto.vatNumber?.trim() || null } : {}),
      ...(dto.companyNumber !== undefined ? { companyNumber: dto.companyNumber?.trim() || null } : {}),
      ...(dto.paymentTerms !== undefined ? { paymentTerms: dto.paymentTerms?.trim() || '30 days' } : {}),
      ...(dto.creditLimit !== undefined ? { creditLimit: dto.creditLimit } : {}),
      ...(dto.catalogueJson !== undefined
        ? { catalogueJson: dto.catalogueJson as Prisma.InputJsonValue }
        : {}),
      ...(dto.notes !== undefined ? { notes: dto.notes?.trim() || null } : {}),
    });
  }

  async remove(id: number) {
    await this.repo.delete(id);
    return { ok: true };
  }
}
