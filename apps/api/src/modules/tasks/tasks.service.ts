import { Injectable, NotFoundException } from '@nestjs/common';
import { StoreService } from '../../common/store.service';
import type { Task, Paginated } from '@drone/shared';
import { CreateTaskDto } from './dtos/create-task.dto';

export interface TaskQuery {
  city?: string;
  industry?: string;
  status?: string;
  page?: number;
}

@Injectable()
export class TasksService {
  constructor(private readonly store: StoreService) {}

  findAll(q: TaskQuery): Paginated<Task> {
    let list = [...this.store.tasks];
    if (q.city) list = list.filter((t) => t.city === q.city);
    if (q.industry) list = list.filter((t) => t.industry === q.industry);
    if (q.status) list = list.filter((t) => t.status === q.status);
    const page = q.page ?? 1;
    const pageSize = 12;
    const start = (page - 1) * pageSize;
    return { items: list.slice(start, start + pageSize), total: list.length, page, pageSize };
  }

  findOne(id: string): Task {
    const t = this.store.tasks.find((x) => x.id === id);
    if (!t) throw new NotFoundException('任务不存在');
    return t;
  }

  create(dto: CreateTaskDto): Task {
    const task: Task = {
      id: this.store.nextId('t'),
      title: dto.title,
      description: dto.description,
      industry: dto.industry as Task['industry'],
      city: dto.city,
      region: dto.region,
      country: dto.country,
      location: { lat: dto.location.lat, lng: dto.location.lng },
      deadline: dto.deadline,
      budget: dto.budget,
      budgetType: dto.budgetType,
      status: 'open',
      escrow: 'none',
      posterId: dto.posterId,
      requiredDeliverables: dto.requiredDeliverables as Task['requiredDeliverables'],
      createdAt: new Date().toISOString(),
      radiusMeters: dto.radiusMeters,
    };
    this.store.tasks.push(task);
    return task;
  }
}
