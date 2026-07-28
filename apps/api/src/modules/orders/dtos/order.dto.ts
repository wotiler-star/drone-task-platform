import { IsString, IsNotEmpty, IsIn, IsOptional, IsArray, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import type { DeliverableType, DeliverableStatus } from '@drone/shared';

/** 飞手接单 */
export class AcceptOrderDto {
  @IsString()
  @IsNotEmpty()
  pilotId: string;
}

/** 提交交付物时的单条输入 */
export class DeliverableInputDto {
  @IsIn(['orthomosaic', 'pointcloud', 'mesh', 'thermal', 'video', 'report'])
  type: DeliverableType;
  @IsString()
  @IsNotEmpty()
  title: string;
  @IsString()
  @IsNotEmpty()
  url: string;
  @IsOptional()
  @IsString()
  thumbnailUrl?: string;
  @IsOptional()
  @IsString()
  note?: string;
}

/** 飞手提交交付 */
export class SubmitOrderDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DeliverableInputDto)
  deliverables: DeliverableInputDto[];
}

/** 提起纠纷 */
export class DisputeOrderDto {
  @IsOptional()
  @IsString()
  reason?: string;
}

/** 我的订单查询 */
export class OrderQueryDto {
  @IsOptional() pilotId?: string;
  @IsOptional() posterId?: string;
  @IsOptional()
  @IsIn(['open', 'matched', 'in_progress', 'delivered', 'completed', 'cancelled'])
  status?: string;
}

/** 交付物逐件验收（发布方） */
export class AcceptDeliverableDto {
  @IsString()
  @IsNotEmpty()
  deliverableId: string;
  @IsIn(['accepted', 'rejected'])
  status: DeliverableStatus;
}

/** 新增协作标注（发布方 / 飞手） */
export class AnnotationDto {
  @IsString()
  @IsNotEmpty()
  text: string;
  /** 归一化坐标 0..1 */
  @IsNotEmpty()
  x: number;
  @IsNotEmpty()
  y: number;
  @IsString()
  @IsNotEmpty()
  author: string;
  /** 3D 模型/点云落点时的相机姿态（可选） */
  @IsOptional()
  view?: { rx: number; ry: number };
}

/** 飞手退回后重新提交版本 */
export class ResubmitDto {
  @IsString()
  @IsNotEmpty()
  url: string;
  @IsOptional()
  @IsString()
  note?: string;
  @IsOptional()
  @IsString()
  author?: string;
}
