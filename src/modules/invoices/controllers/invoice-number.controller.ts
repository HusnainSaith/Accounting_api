import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../../common/guards/roles.guard';
import { Roles } from '../../../common/decorators/roles.decorator';
import { UserRole } from '../../../common/enums/country.enum';
import { InvoiceNumberService } from '../services/invoice-number.service';

@ApiTags('Invoice Numbers')
@Controller('invoice-numbers')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class InvoiceNumberController {
  constructor(private readonly invoiceNumberService: InvoiceNumberService) {}

  @Get('validate/:companyId/:invoiceNumber')
  @Roles(UserRole.OWNER, UserRole.ACCOUNTANT)
  @ApiOperation({ summary: 'Validate an invoice number format and sequence' })
  @ApiResponse({ status: 200, description: 'Invoice number is valid' })
  @ApiResponse({ status: 400, description: 'Invalid invoice number format' })
  async validateInvoiceNumber(
    @Param('companyId') companyId: string,
    @Param('invoiceNumber') invoiceNumber: string,
  ) {
    // Format: INV-YYYYMM-NNNNN
    const regex = /^INV-(\d{4})(\d{2})-(\d{5})$/;
    const match = invoiceNumber.match(regex);
    
    if (!match) {
      return {
        valid: false,
        error: 'Invalid invoice number format. Expected format: INV-YYYYMM-NNNNN',
      };
    }

    const [, year, month, sequence] = match;
    const sequenceNumber = parseInt(sequence, 10);
    
    // Get the latest sequence for this company/year/month
    const latest = await this.invoiceNumberService.getLatestSequence(
      companyId,
      parseInt(year, 10),
      parseInt(month, 10),
    );

    return {
      valid: sequenceNumber <= latest,
      currentSequence: latest,
      parsed: {
        year: parseInt(year, 10),
        month: parseInt(month, 10),
        sequence: sequenceNumber,
      },
    };
  }
}