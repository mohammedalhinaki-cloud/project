import { describe, expect, it } from 'vitest';
import { CUSTOMER, PAYMENT, STOCK, evaluateOrder } from './decisionEngine';

const baseOrder = {
  stock: STOCK.AVAILABLE,
  payment: PAYMENT.SUCCESS,
  customer: CUSTOMER.COMPLETE,
};

describe('محرك قرار تأكيد الطلبات', () => {
  it('يطبق القاعدة الرابعة عندما تكون كل الشروط صحيحة', () => {
    const result = evaluateOrder(baseOrder);
    expect(result.rule).toBe(4);
    expect(result.status).toBe('confirmed');
    expect(result.conditions.every((item) => item.passed)).toBe(true);
  });

  it('يطبق القاعدة الثالثة عند نقص العنوان فقط', () => {
    const result = evaluateOrder({ ...baseOrder, customer: CUSTOMER.INCOMPLETE });
    expect(result.rule).toBe(3);
    expect(result.status).toBe('address_pending');
    expect(result.conditions.map((item) => item.passed)).toEqual([true, true, false]);
  });

  it('يطبق القاعدة الثانية عند فشل الدفع ولا يعتمد العنوان', () => {
    const result = evaluateOrder({ ...baseOrder, payment: PAYMENT.FAILED });
    expect(result.rule).toBe(2);
    expect(result.status).toBe('payment_pending');
    expect(result.conditions[2].evaluated).toBe(false);
  });

  it.each([PAYMENT.SUCCESS, PAYMENT.FAILED])(
    'يعطي نفاد المخزون أولوية مطلقة عندما يكون الدفع %s',
    (payment) => {
      for (const customer of Object.values(CUSTOMER)) {
        const result = evaluateOrder({
          stock: STOCK.UNAVAILABLE,
          payment,
          customer,
        });
        expect(result.rule).toBe(1);
        expect(result.status).toBe('cancelled');
        expect(result.conditions[1].evaluated).toBe(false);
        expect(result.conditions[2].evaluated).toBe(false);
      }
    },
  );

  it('يغطي جميع تركيبات الشروط الثماني بالقاعدة الصحيحة', () => {
    const expected = {
      'available-success-complete': 4,
      'available-success-incomplete': 3,
      'available-failed-complete': 2,
      'available-failed-incomplete': 2,
      'unavailable-success-complete': 1,
      'unavailable-success-incomplete': 1,
      'unavailable-failed-complete': 1,
      'unavailable-failed-incomplete': 1,
    };

    for (const stock of Object.values(STOCK)) {
      for (const payment of Object.values(PAYMENT)) {
        for (const customer of Object.values(CUSTOMER)) {
          const result = evaluateOrder({ stock, payment, customer });
          expect(result.rule).toBe(expected[`${stock}-${payment}-${customer}`]);
        }
      }
    }
  });

  it('يرفض قيم الشروط غير المعروفة بدلاً من اتخاذ قرار خاطئ', () => {
    expect(() => evaluateOrder({ ...baseOrder, stock: 'unknown' })).toThrow();
    expect(() => evaluateOrder(null)).toThrow();
  });
});
