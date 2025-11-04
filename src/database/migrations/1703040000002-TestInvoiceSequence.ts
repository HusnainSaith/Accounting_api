import { MigrationInterface, QueryRunner } from 'typeorm';

export class TestInvoiceSequence1703040000002 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Test data setup
    const companyId1 = '00000000-0000-0000-0000-000000000001';
    const companyId2 = '00000000-0000-0000-0000-000000000002';

    // Test the next_invoice_sequence function for current month
    const r1 = await queryRunner.query(
      'SELECT * FROM next_invoice_sequence($1)',
      [companyId1],
    );
    const r2 = await queryRunner.query(
      'SELECT * FROM next_invoice_sequence($1)',
      [companyId1],
    );
    const r3 = await queryRunner.query(
      'SELECT * FROM next_invoice_sequence($1)',
      [companyId2],
    );

    console.log('Test results:');
    console.log('Company 1 - First sequence:', r1[0]);
    console.log('Company 1 - Second sequence:', r2[0]);
    console.log('Company 2 - First sequence:', r3[0]);

    // Expected output example:
    // Company 1 - First sequence: { sequence_number: 1, year: 2023, month: 12 }
    // Company 1 - Second sequence: { sequence_number: 2, year: 2023, month: 12 }
    // Company 2 - First sequence: { sequence_number: 1, year: 2023, month: 12 }
  }

  public async down(_queryRunner: QueryRunner): Promise<void> {
    // No need for down migration as this is just a test
  }
}
