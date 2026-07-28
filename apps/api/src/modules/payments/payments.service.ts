import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { StoreService } from '../../common/store.service';
import type { EscrowStatus, Task } from '@drone/shared';

@Injectable()
export class PaymentsService {
  constructor(private readonly store: StoreService) {}

  private transition(id: string, from: EscrowStatus | EscrowStatus[], to: EscrowStatus): Task {
    const task = this.store.tasks.find((t) => t.id === id);
    if (!task) throw new NotFoundException('任务不存在');
    const allowed = Array.isArray(from) ? from : [from];
    if (!allowed.includes(task.escrow)) {
      throw new BadRequestException(`当前托管状态 ${task.escrow} 不允许执行该操作`);
    }
    task.escrow = to;
    return task;
  }

  fund(taskId: string): Task {
    return this.transition(taskId, 'none', 'funded');
  }
  release(taskId: string): Task {
    return this.transition(taskId, 'funded', 'released');
  }
  refund(taskId: string): Task {
    return this.transition(taskId, 'funded', 'refunded');
  }
  dispute(taskId: string): Task {
    return this.transition(taskId, ['funded', 'released'], 'disputed');
  }
}
