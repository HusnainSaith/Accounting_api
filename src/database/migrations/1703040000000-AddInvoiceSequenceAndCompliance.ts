import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableColumn,
  TableIndex,
} from 'typeorm';

export class AddInvoiceSequenceAndCompliance1703040000000
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    // 1. Create invoice_sequences table to track per-company sequences
    await queryRunner.createTable(
      new Table({
        name: 'invoice_sequences',
        columns: [
          {
            name: 'id',
            type: 'uuid',
            isPrimary: true,
            generationStrategy: 'uuid',
            default: 'gen_random_uuid()',
          },
          {
            name: 'company_id',
            type: 'uuid',
          },
          {
            name: 'year',
            type: 'int',
          },
          {
            name: 'current_value',
            type: 'bigint',
            default: 0,
          },
          {
            name: 'prefix',
            type: 'varchar',
            length: '10',
            default: "'INV'",
          },
          {
            name: 'created_at',
            type: 'timestamp',
            default: 'CURRENT_TIMESTAMP',
          },
          {
            name: 'updated_at',
            type: 'timestamp',
            default: 'CURRENT_TIMESTAMP',
          },
        ],
      }),
      true,
    );

    // Add unique constraint for company_id + year combination
    await queryRunner.createIndex(
      'invoice_sequences',
      new TableIndex({
        name: 'IDX_invoice_sequences_company_year',
        columnNames: ['company_id', 'year'],
        isUnique: true,
      }),
    );

    // 2. Add new columns to invoices table for FTA compliance
    // Add columns individually and guard against existing columns so migration is idempotent
    if (!(await queryRunner.hasColumn('invoices', 'invoice_type')))
      await queryRunner.addColumn(
        'invoices',
        new TableColumn({
          name: 'invoice_type',
          type: 'enum',
          enum: ['full', 'simplified'],
          default: "'simplified'",
        }),
      );

    if (!(await queryRunner.hasColumn('invoices', 'supply_date')))
      await queryRunner.addColumn(
        'invoices',
        new TableColumn({
          name: 'supply_date',
          type: 'date',
          isNullable: true,
        }),
      );

    if (!(await queryRunner.hasColumn('invoices', 'exchange_rate')))
      await queryRunner.addColumn(
        'invoices',
        new TableColumn({
          name: 'exchange_rate',
          type: 'decimal',
          precision: 10,
          scale: 4,
          default: 1,
        }),
      );

    if (!(await queryRunner.hasColumn('invoices', 'currency')))
      await queryRunner.addColumn(
        'invoices',
        new TableColumn({
          name: 'currency',
          type: 'varchar',
          length: '3',
          default: "'AED'",
        }),
      );

    if (!(await queryRunner.hasColumn('invoices', 'total_amount_aed')))
      await queryRunner.addColumn(
        'invoices',
        new TableColumn({
          name: 'total_amount_aed',
          type: 'decimal',
          precision: 10,
          scale: 2,
          isNullable: true,
        }),
      );

    if (!(await queryRunner.hasColumn('invoices', 'sequence_number')))
      await queryRunner.addColumn(
        'invoices',
        new TableColumn({
          name: 'sequence_number',
          type: 'bigint',
          isNullable: true,
        }),
      );

    // 3. Add company_invoice_prefix column to company_settings (guarded)
    if (!(await queryRunner.hasColumn('company_settings', 'invoice_prefix'))) {
      await queryRunner.addColumn(
        'company_settings',
        new TableColumn({
          name: 'invoice_prefix',
          type: 'varchar',
          length: '10',
          default: "'INV'",
          isNullable: true,
        }),
      );
    }

    // 4. Create a function to generate the next invoice number
    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION next_invoice_number(
        company_id uuid,
        prefix varchar DEFAULT 'INV'
      )
      RETURNS TABLE (
        sequence_number bigint,
        invoice_number varchar
      )
      LANGUAGE plpgsql
      AS $$
      DECLARE
        year int;
        next_val bigint;
      BEGIN
        year := EXTRACT(YEAR FROM CURRENT_DATE);
        
        -- Insert or update sequence for this company and year
        INSERT INTO invoice_sequences (company_id, year, current_value, prefix)
        VALUES (company_id, year, 0, prefix)
        ON CONFLICT (company_id, year) 
        DO UPDATE SET current_value = invoice_sequences.current_value + 1
        RETURNING current_value INTO next_val;
        
        RETURN QUERY
        SELECT 
          next_val as sequence_number,
          prefix || '-' || to_char(year, 'FM0000') || '-' || 
          to_char(next_val, 'FM000000') as invoice_number;
      END;
      $$;
    `);

    // 5. Create unique constraint on company_id + sequence_number
    await queryRunner.createIndex(
      'invoices',
      new TableIndex({
        name: 'IDX_invoices_company_sequence',
        columnNames: ['company_id', 'sequence_number'],
        isUnique: true,
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Drop everything in reverse order (guarded)
    const invoicesTable = await queryRunner.getTable('invoices');
    if (
      invoicesTable &&
      invoicesTable.indices.some(
        (i) => i.name === 'IDX_invoices_company_sequence',
      )
    ) {
      await queryRunner.dropIndex('invoices', 'IDX_invoices_company_sequence');
    }

    await queryRunner.query('DROP FUNCTION IF EXISTS next_invoice_number');

    if (await queryRunner.hasColumn('company_settings', 'invoice_prefix')) {
      await queryRunner.dropColumn('company_settings', 'invoice_prefix');
    }

    const invoiceCols = [
      'invoice_type',
      'supply_date',
      'exchange_rate',
      'currency',
      'total_amount_aed',
      'sequence_number',
    ];

    for (const col of invoiceCols) {
      if (await queryRunner.hasColumn('invoices', col)) {
        await queryRunner.dropColumn('invoices', col);
      }
    }

    const seqTable = await queryRunner.getTable('invoice_sequences');
    if (
      seqTable &&
      seqTable.indices.some(
        (i) => i.name === 'IDX_invoice_sequences_company_year',
      )
    ) {
      await queryRunner.dropIndex(
        'invoice_sequences',
        'IDX_invoice_sequences_company_year',
      );
    }

    if (await queryRunner.hasTable('invoice_sequences')) {
      await queryRunner.dropTable('invoice_sequences');
    }
  }
}
