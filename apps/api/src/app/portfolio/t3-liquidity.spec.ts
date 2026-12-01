import { BuyingPower } from '../../models/rules/liquidity/buying-power';
import { I18nService } from '../../services/i18n/i18n.service';
import { RulesService } from './rules.service';

const translation = {
  getTranslation: ({ id }: { id: string }) => id
} as I18nService;

function rule(cash: number) {
  return new BuyingPower({
    buyingPower: cash,
    exchangeRateDataService: null,
    i18nService: translation,
    languageCode: 'en'
  });
}

describe('T3 - X-Ray liquidity: unit', () => {
  it.each([
    [0, 0, false, 'false.zero'],
    [999, 1000, false, 'false.min'],
    [1000, 1000, true, 'true'],
    [1001, 1000, true, 'true'],
    [-1, 0, false, 'false.min']
  ] as const)('cash %s / threshold %s', (cash, thresholdMin, value, message) => {
    expect(rule(cash).evaluate({
      baseCurrency: 'USD', locale: 'en-US', isActive: true, thresholdMin
    })).toEqual({ value, evaluation: 'rule.liquidityBuyingPower.' + message });
  });
});

describe('T3 - X-Ray liquidity: integration', () => {
  it.each([[999, false], [1000, true], [1001, true]] as const)(
    'applies configured threshold to cash %s', async (cash, value) => {
      const result = await new RulesService().evaluate([rule(cash)], {
        baseCurrency: 'USD', locale: 'en-US',
        xRayRules: { BuyingPower: { isActive: true, thresholdMin: 1000 } }
      });
      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({ key: 'BuyingPower', isActive: true, value });
    }
  );

  it('does not evaluate a disabled rule', async () => {
    const buyingPower = rule(0);
    const evaluate = jest.spyOn(buyingPower, 'evaluate');
    const result = await new RulesService().evaluate([buyingPower], {
      xRayRules: { BuyingPower: { isActive: false, thresholdMin: 1000 } }
    });
    expect(evaluate).not.toHaveBeenCalled();
    expect(result[0]).toEqual({
      key: 'BuyingPower', isActive: false, name: 'rule.liquidityBuyingPower'
    });
  });
});
