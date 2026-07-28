import { Global, Module } from '@nestjs/common';
import { DatabaseService } from './database.service';

/** 全局数据库模块：任何模块均可注入 DatabaseService 以访问 PostGIS。 */
@Global()
@Module({
  providers: [DatabaseService],
  exports: [DatabaseService],
})
export class DatabaseModule {}
