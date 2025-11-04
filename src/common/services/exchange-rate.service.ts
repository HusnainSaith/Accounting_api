import { Injectable } from '@nestjs/common';

@Injectable()
export class ExchangeRateService {
  // Minimal placeholder service for MVP. Returns 1.0 for AED and
  // provides a hook to implement real exchange rate lookup later.
  async getRate(fromCurrency: string, toCurrency: string): Promise<number> {
    if (!fromCurrency || !toCurrency || fromCurrency === toCurrency) return 1.0;
    // TODO: integrate with a real FX provider and cache rates.
    return 1.0;
  }
}
