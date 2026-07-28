import { Injectable } from '@nestjs/common';
import type { Pilot, Task, Review } from '@drone/shared';

/**
 * 内存数据存储（生产环境替换为 PostgreSQL + PostGIS）。
 * 这里集中持有领域集合，并对外提供查询/写入方法，
 * 上层模块只依赖本服务，未来切换到 ORM 时无需改动业务代码。
 */
@Injectable()
export class StoreService {
  pilots: Pilot[] = [
    {
      id: 'p-1001', name: '李航', city: '深圳', region: '广东', country: '中国',
      location: { lat: 22.5431, lng: 114.0579 }, industries: ['mapping', 'inspection'],
      fleet: ['DJI Mavic 3 Enterprise', 'DJI Matrice 350 RTK'], verification: 'trusted', trustToken: 'TW-7F3A9C',
      rating: 4.9, reviewCount: 212, completedTasks: 340, responseMins: 12, hourlyRate: 480,
      bio: '8 年测绘与电力巡检经验，持有 CAAC 超视距执照。', portfolio: [], joinedAt: '2021-03-12T00:00:00.000Z',
    },
    {
      id: 'p-1002', name: '王璐', city: '北京', region: '北京', country: '中国',
      location: { lat: 39.9042, lng: 116.4074 }, industries: ['cinema', 'realestate'],
      fleet: ['DJI Inspire 3', 'DJI Mavic 3 Cine'], verification: 'verified',
      rating: 4.8, reviewCount: 156, completedTasks: 198, responseMins: 20, hourlyRate: 600,
      bio: '影视航拍导演，服务多家地产与汽车品牌。', portfolio: [], joinedAt: '2020-09-01T00:00:00.000Z',
    },
    {
      id: 'p-1003', name: '陈松', city: '成都', region: '四川', country: '中国',
      location: { lat: 30.5728, lng: 104.0668 }, industries: ['agriculture', 'environment'],
      fleet: ['DJI Agras T50', 'DJI Mavic 3M'], verification: 'verified',
      rating: 4.7, reviewCount: 98, completedTasks: 145, responseMins: 35, hourlyRate: 360,
      bio: '农业植保与遥感监测，服务川渝地区 5 万亩农田。', portfolio: [], joinedAt: '2022-01-15T00:00:00.000Z',
    },
    {
      id: 'p-1004', name: '赵敏', city: '上海', region: '上海', country: '中国',
      location: { lat: 31.2304, lng: 121.4737 }, industries: ['mapping', 'realestate'],
      fleet: ['DJI Matrice 350 RTK', 'DJI Mavic 3 Enterprise'], verification: 'trusted', trustToken: 'TW-2B8D11',
      rating: 4.95, reviewCount: 301, completedTasks: 420, responseMins: 9, hourlyRate: 520,
      bio: '城市更新与施工进度航测专家。', portfolio: [], joinedAt: '2019-06-20T00:00:00.000Z',
    },
    {
      id: 'p-1005', name: '周野', city: '杭州', region: '浙江', country: '中国',
      location: { lat: 30.2741, lng: 120.1551 }, industries: ['inspection', 'security'],
      fleet: ['DJI Matrice 30T', 'DJI Mavic 3T'], verification: 'verified',
      rating: 4.6, reviewCount: 74, completedTasks: 110, responseMins: 28, hourlyRate: 440,
      bio: '应急搜救与园区安防巡检，支持热成像夜视。', portfolio: [], joinedAt: '2022-11-02T00:00:00.000Z',
    },
    {
      id: 'p-1006', name: '吴桐', city: '广州', region: '广东', country: '中国',
      location: { lat: 23.1291, lng: 113.2644 }, industries: ['mapping', 'environment'],
      fleet: ['DJI Matrice 350 RTK', 'DJI Mavic 3M'], verification: 'verified',
      rating: 4.75, reviewCount: 132, completedTasks: 176, responseMins: 18, hourlyRate: 470,
      bio: '环保遥感与水体监测。', portfolio: [], joinedAt: '2021-08-09T00:00:00.000Z',
    },
  ];

  tasks: Task[] = [
    {
      id: 't-2001', title: '深圳湾跨海桥定期巡检', description: '桥梁拉索与桥面 quarterly 巡检，输出热成像缺陷报告。',
      industry: 'inspection', city: '深圳', region: '广东', country: '中国',
      location: { lat: 22.48, lng: 113.93 }, deadline: '2026-08-15T00:00:00.000Z',
      budget: 18000, budgetType: 'fixed', status: 'open', escrow: 'none', posterId: 'u-9001',
      requiredDeliverables: ['orthomosaic', 'thermal', 'report'], createdAt: '2026-07-20T00:00:00.000Z', radiusMeters: 3000,
    },
    {
      id: 't-2002', title: '北京通州新城 50 公顷地形测绘', description: '城市规划 1:500 正射影像与 DEM。',
      industry: 'mapping', city: '北京', region: '北京', country: '中国',
      location: { lat: 39.89, lng: 116.66 }, deadline: '2026-09-01T00:00:00.000Z',
      budget: 42000, budgetType: 'fixed', status: 'open', escrow: 'none', posterId: 'u-9002',
      requiredDeliverables: ['orthomosaic', 'mesh'], createdAt: '2026-07-18T00:00:00.000Z', radiusMeters: 800,
    },
    {
      id: 't-2003', title: '成都周边茶园变量施药', description: '2000 亩茶园春季植保。',
      industry: 'agriculture', city: '成都', region: '四川', country: '中国',
      location: { lat: 30.6, lng: 103.9 }, deadline: '2026-08-05T00:00:00.000Z',
      budget: 26000, budgetType: 'fixed', status: 'matched', escrow: 'funded', posterId: 'u-9003', pilotId: 'p-1003',
      requiredDeliverables: ['orthomosaic', 'thermal'], createdAt: '2026-07-10T00:00:00.000Z', radiusMeters: 5000,
    },
    {
      id: 't-2004', title: '上海陆家嘴写字楼营销航拍', description: '4K 环绕运镜 + 实景三维。',
      industry: 'realestate', city: '上海', region: '上海', country: '中国',
      location: { lat: 31.24, lng: 121.5 }, budget: 12000, budgetType: 'fixed', status: 'open', escrow: 'none',
      posterId: 'u-9004', requiredDeliverables: ['video', 'mesh'], createdAt: '2026-07-22T00:00:00.000Z', radiusMeters: 1000,
    },
    {
      id: 't-2005', title: '杭州亚运场馆应急疏散演练航拍', description: '夜间安防巡飞 + 热成像。',
      industry: 'security', city: '杭州', region: '浙江', country: '中国',
      location: { lat: 30.23, lng: 120.16 }, deadline: '2026-08-20T00:00:00.000Z',
      budget: 9000, budgetType: 'fixed', status: 'open', escrow: 'none', posterId: 'u-9005',
      requiredDeliverables: ['thermal', 'video', 'report'], createdAt: '2026-07-15T00:00:00.000Z', radiusMeters: 1500,
    },
    {
      id: 't-2006', title: '广州河涌环保遥感监测', description: '两期影像比对识别排污口。',
      industry: 'environment', city: '广州', region: '广东', country: '中国',
      location: { lat: 23.13, lng: 113.26 }, deadline: '2026-09-10T00:00:00.000Z',
      budget: 15000, budgetType: 'fixed', status: 'open', escrow: 'none', posterId: 'u-9006',
      requiredDeliverables: ['orthomosaic', 'report'], createdAt: '2026-07-12T00:00:00.000Z', radiusMeters: 2000,
    },
  ];

  reviews: Review[] = [
    { id: 'r-1', taskId: 't-2001', pilotId: 'p-1001', authorName: '某能源集团', rating: 5, comment: '热成像缺陷定位精准，报告专业。', createdAt: '2026-06-30T00:00:00.000Z', dimensions: { quality: 5, punctuality: 5, communication: 5 } },
    { id: 'r-2', taskId: 't-2004', pilotId: 'p-1002', authorName: '某地产公司', rating: 5, comment: '运镜稳定，交付快。', createdAt: '2026-06-18T00:00:00.000Z', dimensions: { quality: 5, punctuality: 4, communication: 5 } },
  ];

  nextId(prefix: string): string {
    return `${prefix}-${Date.now().toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`;
  }
}
