import { Module } from '@nestjs/common';
import { CountryConfigService } from './services/country-config.service';
import { ExchangeRateService } from './services/exchange-rate.service';

@Module({
  providers: [CountryConfigService, ExchangeRateService],
  exports: [CountryConfigService, ExchangeRateService],
})
export class CommonModule {}