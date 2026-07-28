import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { StoreService } from '../../common/store.service';
import { PaymentsService } from '../../modules/payments/payments.service';
import type { Task, Deliverable, DeliverableStatus } from '@drone/shared';

/**
 * 订单履约服务：把"发任务 → 接单 → 作业 → 交付 → 验收放款"跑通。
 * 订单即被接单后的 Task，本服务驱动 Task.status 与 EscrowStatus（担保资金由 PaymentsService 管理）。
 */
@Injectable()
export class OrdersService {
  constructor(
    private readonly store: StoreService,
    private readonly payments: PaymentsService,
  ) {}

  private get(taskId: string): Task {
    const t = this.store.tasks.find((x) => x.id === taskId);
    if (!t) throw new NotFoundException('任务不存在');
    return t;
  }

  /** 飞手接单：锁定接单方，状态 matched；有预算则自动托管资金（演示闭环） */
  accept(taskId: string, pilotId: string): Task {
    const t = this.get(taskId);
    if (t.status !== 'open') {
      throw new BadRequestException(`任务当前状态「${t.status}」不可接单，仅招募中可接`);
    }
    t.pilotId = pilotId;
    t.status = 'matched';
    t.assignedAt = new Date().toISOString();
    if (t.escrow === 'none' && t.budget > 0) {
      this.payments.fund(taskId); // 自动托管，便于一键演示
    }
    return t;
  }

  /** 开始作业：matched → in_progress */
  start(taskId: string): Task {
    const t = this.get(taskId);
    if (t.status !== 'matched') {
      throw new BadRequestException(`仅「已接单」状态可开始作业，当前为「${t.status}」`);
    }
    t.status = 'in_progress';
    t.startedAt = new Date().toISOString();
    return t;
  }

  /** 飞手提交交付：in_progress → delivered，写入交付物（逐件待验收） */
  submit(taskId: string, deliverables: { type: Task['requiredDeliverables'][number]; title: string; url: string; thumbnailUrl?: string; note?: string }[]): Task {
    const t = this.get(taskId);
    if (t.status !== 'in_progress') {
      throw new BadRequestException(`仅「执行中」可提交交付，当前为「${t.status}」`);
    }
    const now = new Date().toISOString();
    t.deliverables = deliverables.map((d) => ({
      id: this.store.nextId('d'),
      type: d.type,
      title: d.title,
      url: d.url,
      thumbnailUrl: d.thumbnailUrl,
      note: d.note,
      createdAt: now,
      status: 'pending' as DeliverableStatus,
    }));
    t.status = 'delivered';
    t.submittedAt = now;
    return t;
  }

  /** 发布方验收通过：delivered → completed，托管资金放款 */
  complete(taskId: string): Task {
    const t = this.get(taskId);
    if (t.status !== 'delivered') {
      throw new BadRequestException(`仅「待验收」可确认完成，当前为「${t.status}」`);
    }
    t.status = 'completed';
    t.completedAt = new Date().toISOString();
    if (t.escrow === 'funded') this.payments.release(taskId);
    return t;
  }

  /** 提起纠纷：托管资金转 disputed（任务保持待验收，等待仲裁） */
  dispute(taskId: string, reason?: string): Task {
    const t = this.get(taskId);
    if (t.status !== 'delivered') {
      throw new BadRequestException(`仅「待验收」阶段可提起纠纷，当前为「${t.status}」`);
    }
    this.payments.dispute(taskId);
    t.disputeReason = reason;
    return t;
  }

  /** 取消：open/matched → cancelled；若已托管则退款 */
  cancel(taskId: string): Task {
    const t = this.get(taskId);
    if (t.status !== 'open' && t.status !== 'matched') {
      throw new BadRequestException(`仅「招募中/已接单」可取消，当前为「${t.status}」`);
    }
    if (t.escrow === 'funded') this.payments.refund(taskId);
    t.status = 'cancelled';
    return t;
  }

  /** 发布方逐件验收/退回交付物 */
  acceptDeliverable(taskId: string, deliverableId: string, status: DeliverableStatus): Task {
    const t = this.get(taskId);
    if (t.status !== 'delivered') {
      throw new BadRequestException(`仅「待验收」阶段可验收交付物，当前为「${t.status}」`);
    }
    const d = (t.deliverables ?? []).find((x) => x.id === deliverableId);
    if (!d) throw new NotFoundException('交付物不存在');
    d.status = status;
    return t;
  }

  /** 新增协作标注（发布方 / 飞手），任务已交付（delivered）或已完成（completed）均可 */
  addAnnotation(
    taskId: string,
    deliverableId: string,
    input: { text: string; x: number; y: number; author: string; view?: { rx: number; ry: number } },
  ): Task {
    const t = this.get(taskId);
    if (t.status !== 'delivered' && t.status !== 'completed') {
      throw new BadRequestException(`仅「待验收/已完成」阶段可标注，当前为「${t.status}」`);
    }
    const d = (t.deliverables ?? []).find((x) => x.id === deliverableId);
    if (!d) throw new NotFoundException('交付物不存在');
    d.annotations = d.annotations ?? [];
    d.annotations.push({
      id: this.store.nextId('anno'),
      x: input.x,
      y: input.y,
      text: input.text,
      author: input.author,
      createdAt: new Date().toISOString(),
      resolved: false,
      view: input.view,
    });
    return t;
  }

  /** 飞手退回后重新提交版本：追加 versions，并将该交付物重置为待验收 */
  resubmitDeliverable(
    taskId: string,
    deliverableId: string,
    input: { url: string; note?: string; author?: string },
  ): Task {
    const t = this.get(taskId);
    if (t.status !== 'delivered') {
      throw new BadRequestException(`仅「待验收」阶段可重新提交，当前为「${t.status}」`);
    }
    const d = (t.deliverables ?? []).find((x) => x.id === deliverableId);
    if (!d) throw new NotFoundException('交付物不存在');
    const now = new Date().toISOString();
    d.versions = d.versions ?? [];
    d.versions.push({
      id: this.store.nextId('v'),
      url: input.url,
      createdAt: now,
      note: input.note,
      author: input.author ?? '飞手',
      status: d.status,
    });
    d.url = input.url;
    d.note = input.note ?? d.note;
    d.status = 'pending';
    return t;
  }

  /** 我的订单：按飞手 / 发布方 / 状态筛选 */
  listMy(q: { pilotId?: string; posterId?: string; status?: string }): Task[] {
    let list = [...this.store.tasks];
    if (q.pilotId) list = list.filter((t) => t.pilotId === q.pilotId);
    if (q.posterId) list = list.filter((t) => t.posterId === q.posterId);
    if (q.status) list = list.filter((t) => t.status === q.status);
    return list;
  }
}
