# Invoice Number Sequence Format

## Overview
The system implements a monthly sequential numbering system for invoices that complies with FTA requirements and ensures proper tracking and auditing.

## Format Specification
- Pattern: `INV-YYYYMM-NNNNN`
- Example: `INV-202511-00001`

### Components
1. **Prefix**: `INV-`
   - Static prefix indicating invoice document

2. **Date Component**: `YYYYMM`
   - `YYYY`: 4-digit year (e.g., 2025)
   - `MM`: 2-digit month (01-12)

3. **Sequence Component**: `NNNNN`
   - 5-digit sequence number
   - Padded with leading zeros
   - Resets monthly per company
   - Range: 00001-99999

## Database Implementation
- Sequence numbers are managed at the database level
- Unique constraint on (company_id, year, month)
- No gaps in sequence (enforced by database function)
- Automatic monthly reset

## Validation
The system provides API endpoints to:
- Generate next sequence number
- Validate existing invoice numbers
- Check sequence gaps
- Query latest sequence for a period

## Usage Examples
1. New Invoice:
   ```typescript
   const { invoiceNumber } = await invoiceNumberService.getNextInvoiceNumber(companyId);
   // Returns: { sequenceNumber: 1, invoiceNumber: "INV-202511-00001" }
   ```

2. Validate Number:
   ```typescript
   GET /api/invoice-numbers/validate/{companyId}/INV-202511-00001
   // Returns validation status and current sequence info
   ```

## Security Features
- Database-level sequence generation
- Atomic operations prevent duplicates
- Transaction support for rollbacks
- Audit logging of sequence generation

## Important Notes
1. Numbers are company-specific
2. Monthly reset ensures manageable ranges
3. Format supports up to 99,999 invoices per month
4. Built-in validation prevents duplicates
5. Compliant with FTA requirements