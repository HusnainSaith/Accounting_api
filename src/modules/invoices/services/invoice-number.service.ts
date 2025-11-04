import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

@Injectable()
export class InvoiceNumberService {
  constructor(
    @InjectDataSource()
    private dataSource: DataSource,
  ) {}

  async getNextInvoiceNumber(companyId: string): Promise<{ sequenceNumber: number; invoiceNumber: string }> {
    const result = await this.dataSource.query(
      'SELECT * FROM next_invoice_sequence($1)',
      [companyId]
    );

    if (!result?.[0]) {
      throw new Error('Failed to generate invoice number');
    }

    const { sequence_number, year, month } = result[0];
    const sequenceNumber = parseInt(sequence_number);
    const invoiceNumber = this.generateInvoiceNumber(year, month, sequenceNumber);

    return {
      sequenceNumber,
      invoiceNumber,
    };
  }

  async getLatestSequence(companyId: string, year: number, month: number): Promise<number> {
    const result = await this.dataSource.query(
      `SELECT COALESCE(MAX(sequence_number), 0) as max_sequence
       FROM invoices
       WHERE company_id = $1
       AND EXTRACT(YEAR FROM created_at) = $2
       AND EXTRACT(MONTH FROM created_at) = $3`,
      [companyId, year, month]
    );

    return parseInt(result[0]?.max_sequence || '0');
  }

  private generateInvoiceNumber(year: number, month: number, sequenceNumber: number): string {
    const monthStr = String(month).padStart(2, '0');
    const sequence = String(sequenceNumber).padStart(5, '0');
    
    return `INV-${year}${monthStr}-${sequence}`;
  }
}