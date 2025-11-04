import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { InvoicesService } from './invoices.service';
import { InvoicesController } from './invoices.controller';
import { Invoice } from './entities/invoice.entity';
import { InvoiceItem } from './entities/invoice-item.entity';
import { InvoiceSequence } from './entities/invoice-sequence.entity';
import { Customer } from '../customers/entities/customer.entity';
import { Company } from '../companies/entities/company.entity';
import { CommonModule } from '../../common/common.module';
import { AccountingModule } from '../accounting/accounting.module';
import { InvoiceNumberService } from './services/invoice-number.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Invoice, InvoiceItem, InvoiceSequence, Customer, Company]),
    CommonModule,
    AccountingModule,
  ],
  controllers: [InvoicesController],
  providers: [InvoicesService, InvoiceNumberService],
  exports: [InvoicesService],
})
export class InvoicesModule {}