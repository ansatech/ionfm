import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UsersRepository } from './users.repository';

const AVATAR_COLORS = ['#4E7A1C', '#4F7CA3', '#7A62C2', '#B5672A', '#2F8F6B', '#3B6FB6'];

function buildInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return name.trim().slice(0, 2).toUpperCase() || 'U';
}

function sanitizeUser<T extends { passwordHash?: string }>(user: T): Omit<T, 'passwordHash'> {
  const { passwordHash: _omit, ...safe } = user;
  return safe;
}

@Injectable()
export class UsersService {
  constructor(private readonly repo: UsersRepository) {}

  async list() {
    const rows = await this.repo.findAll();
    return rows.map(sanitizeUser);
  }

  async create(dto: CreateUserDto) {
    const email = dto.email.trim().toLowerCase();
    const name = dto.name.trim();
    const existing = await this.repo.findByEmail(email);
    if (existing) {
      throw new ConflictException('An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const created = await this.repo.create({
      email,
      name,
      passwordHash,
      role: dto.role,
      initials: buildInitials(name),
      avatarColor: AVATAR_COLORS[name.length % AVATAR_COLORS.length],
    });

    if (dto.engineerId !== undefined) {
      await this.repo.linkEngineer(created.id, dto.engineerId);
    }

    const full = await this.repo.findById(created.id);
    return sanitizeUser(full!);
  }

  async update(id: number, dto: UpdateUserDto) {
    const existing = await this.repo.findById(id);
    if (!existing) throw new NotFoundException('User not found');

    const data: Record<string, unknown> = {};
    if (dto.email !== undefined) {
      const email = dto.email.trim().toLowerCase();
      if (email !== existing.email) {
        const taken = await this.repo.findByEmail(email);
        if (taken) throw new ConflictException('An account with this email already exists');
        data.email = email;
      }
    }
    if (dto.name !== undefined) {
      const name = dto.name.trim();
      data.name = name;
      data.initials = buildInitials(name);
    }
    if (dto.role !== undefined) data.role = dto.role;
    if (dto.isActive !== undefined) data.isActive = dto.isActive;
    if (dto.password) {
      data.passwordHash = await bcrypt.hash(dto.password, 10);
    }

    if (Object.keys(data).length > 0) {
      await this.repo.update(id, data);
    }

    if (dto.engineerId !== undefined) {
      await this.repo.linkEngineer(id, dto.engineerId);
    }

    const full = await this.repo.findById(id);
    return sanitizeUser(full!);
  }
}
