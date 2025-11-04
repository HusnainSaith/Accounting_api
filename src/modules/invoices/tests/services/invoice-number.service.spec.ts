import { Test, TestingModule } from '@nestjs/testing';
import { InvoiceNumberService } from '../../services/invoice-number.service';
import { DataSource } from 'typeorm';

describe('InvoiceNumberService', () => {
  let service: InvoiceNumberService;
  let dataSource: DataSource;

  const mockDataSource = {
    query: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InvoiceNumberService,
        {
          provide: DataSource,
          useValue: mockDataSource,
        },
        {
          provide: 'CountryConfigService',
          useValue: {
            getCountryConfig: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<InvoiceNumberService>(InvoiceNumberService);
    dataSource = module.get<DataSource>(DataSource);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getNextInvoiceNumber', () => {
    const mockCompanyId = '123e4567-e89b-12d3-a456-426614174000';
    const mockDate = new Date('2025-11-03');

    beforeEach(() => {
      // Mock the current date
      jest.useFakeTimers();
      jest.setSystemTime(mockDate);
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it('should generate correct sequence number and format', async () => {
      // Mock the database response
      mockDataSource.query.mockResolvedValueOnce([{
        sequence_number: '1',
        year: 2025,
        month: 11
      }]);

      const result = await service.getNextInvoiceNumber(mockCompanyId);

      expect(result).toEqual({
        sequenceNumber: 1,
        invoiceNumber: 'INV-202511-00001'
      });

      expect(dataSource.query).toHaveBeenCalledWith(
        'SELECT * FROM next_invoice_sequence($1)',
        [mockCompanyId]
      );
    });

    it('should handle double-digit sequence numbers', async () => {
      mockDataSource.query.mockResolvedValueOnce([{
        sequence_number: '12',
        year: 2025,
        month: 11
      }]);

      const result = await service.getNextInvoiceNumber(mockCompanyId);

      expect(result).toEqual({
        sequenceNumber: 12,
        invoiceNumber: 'INV-202511-00012'
      });
    });

    it('should throw error when database fails', async () => {
      mockDataSource.query.mockResolvedValueOnce([]);

      await expect(service.getNextInvoiceNumber(mockCompanyId))
        .rejects
        .toThrow('Failed to generate invoice number');
    });

    it('should handle month rollover correctly', async () => {
      const decemberDate = new Date('2025-12-31');
      jest.setSystemTime(decemberDate);

      mockDataSource.query.mockResolvedValueOnce([{
        sequence_number: '1',
        year: 2026,
        month: 1
      }]);

      const result = await service.getNextInvoiceNumber(mockCompanyId);

      expect(result).toEqual({
        sequenceNumber: 1,
        invoiceNumber: 'INV-202601-00001'
      });
    });
  });
});