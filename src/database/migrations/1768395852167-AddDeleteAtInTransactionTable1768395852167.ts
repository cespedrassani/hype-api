import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddDeleteAtInTransactionTable1768395852167 implements MigrationInterface {
  name = 'AddDeleteAtInTransactionTable1768395852167';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "transactions" ADD "deletedAt" TIMESTAMP`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "transactions" DROP COLUMN "deletedAt"`);
  }
}
