import { PortfolioController } from './portfolio.controller';
import { PortfolioService } from './portfolio.service';
import { RulesService } from './rules.service';
import { scopes } from '@ghostfolio/common/scopes';

describe('T3 - X-Ray report: backend journey with controlled data', () => {
  function setup(cash: number, restricted = false, active = true) {
    const settings = {
      baseCurrency: 'USD', locale: 'en-US', isRestrictedView: restricted,
      xRayRules: { BuyingPower: { isActive: active, thresholdMin: 1000 } }
    };
    const user = { settings: { settings } };
    const request = { user };
    const i18n = { getTranslation: ({ id }: { id: string }) => id };
    const users = { user: jest.fn().mockResolvedValue(user) };
    const service = new PortfolioService(
      null, null, null, null, null, null, null, null,
      i18n as any, request as any, new RulesService(), null, users as any
    );
    jest.spyOn(service, 'getDetails').mockResolvedValue({
      accounts: {}, holdings: [], markets: {}, marketsAdvanced: {},
      summary: { cash, emergencyFund: { cash: 0 }, activityCount: 0,
        fees: 0, totalBuy: 0, totalSell: 0 }
    } as any);
    const controller = new PortfolioController(
      null, null, { get: () => false } as any, service, request as any
    );
    return controller.getReport({
      userId: 't3-user', scopes: [scopes.portfolioRead, scopes.portfolioReadValues]
    } as any);
  }

  it.each([[999, false], [1000, true], [1001, true]] as const)(
    'reports liquidity for cash %s', async (cash, value) => {
      const report = await setup(cash);
      const liquidity = report.xRay.categories.find(({ key }) => key === 'liquidity');
      expect(liquidity.rules).toEqual([
        expect.objectContaining({ key: 'BuyingPower', isActive: true, value })
      ]);
      expect(report.xRay.statistics).toEqual({
        rulesActiveCount: 3, rulesFulfilledCount: value ? 2 : 1
      });
    }
  );

  it('hides the report rules in restricted view', async () => {
    const report = await setup(1000, true);
    expect(report.xRay.categories.every(({ rules }) => rules === null)).toBe(true);
    expect(report.xRay.statistics).toEqual({ rulesActiveCount: 0, rulesFulfilledCount: 0 });
  });

  it('omits evaluation when liquidity rule is disabled', async () => {
    const report = await setup(1000, false, false);
    const liquidity = report.xRay.categories.find(({ key }) => key === 'liquidity');
    expect(liquidity.rules[0]).toEqual({
      key: 'BuyingPower', isActive: false, name: 'rule.liquidityBuyingPower'
    });
    expect(report.xRay.statistics.rulesActiveCount).toBe(2);
  });
});
