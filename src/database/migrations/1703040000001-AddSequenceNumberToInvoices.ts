import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddSequenceNumberToInvoices1703040000001
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Add sequence_number column if it doesn't exist
    if (!(await queryRunner.hasColumn('invoices', 'sequence_number'))) {
      await queryRunner.addColumn(
        'invoices',
        new TableColumn({
          name: 'sequence_number',
          type: 'bigint',
          isNullable: true, // Make it nullable initially for existing records
        }),
      );

      // Set sequence_number for existing invoices based on creation date
      await queryRunner.query(`
                WITH numbered_invoices AS (
                    SELECT id,
                           ROW_NUMBER() OVER (
                               PARTITION BY company_id, 
                               EXTRACT(YEAR FROM created_at),
                               EXTRACT(MONTH FROM created_at)
                               ORDER BY created_at
                           ) as seq_num
                    FROM invoices
                )
                UPDATE invoices i
                SET sequence_number = ni.seq_num
                FROM numbered_invoices ni
                WHERE i.id = ni.id;
            `);

      // Make sequence_number not nullable after setting values
      await queryRunner.changeColumn(
        'invoices',
        'sequence_number',
        new TableColumn({
          name: 'sequence_number',
          type: 'bigint',
          isNullable: false,
        }),
      );
    }

    // Create function to get next invoice number by month
    await queryRunner.query(`
            CREATE OR REPLACE FUNCTION next_invoice_sequence(p_company_id uuid)
            RETURNS TABLE (
                sequence_number bigint,
                year int,
                month int
            )
            LANGUAGE plpgsql
            AS $$
            DECLARE
                v_year int := EXTRACT(YEAR FROM CURRENT_TIMESTAMP);
                v_month int := EXTRACT(MONTH FROM CURRENT_TIMESTAMP);
                next_seq bigint;
            BEGIN
                -- Get the next sequence number for the current month
                SELECT COALESCE(MAX(invoices.sequence_number), 0) + 1
                INTO next_seq
                FROM invoices
                WHERE company_id = p_company_id
                AND EXTRACT(YEAR FROM created_at) = v_year
                AND EXTRACT(MONTH FROM created_at) = v_month;

                -- Return the values
                RETURN QUERY
                SELECT next_seq, v_year, v_month;
            END;
            $$;
        `);

    // Add an index for efficient lookups (if not exists)
    await queryRunner.query(`
            CREATE INDEX IF NOT EXISTS idx_invoices_company_year_month
            ON invoices (
                company_id, 
                EXTRACT(YEAR FROM created_at),
                EXTRACT(MONTH FROM created_at)
            );
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'DROP INDEX IF EXISTS idx_invoices_company_year_month;',
    );
    await queryRunner.query(
      'DROP FUNCTION IF EXISTS next_invoice_sequence(uuid);',
    );
    if (await queryRunner.hasColumn('invoices', 'sequence_number')) {
      await queryRunner.dropColumn('invoices', 'sequence_number');
    }
  }
}
