export const STOCK = {
  AVAILABLE: 'available',
  UNAVAILABLE: 'unavailable',
};

export const PAYMENT = {
  SUCCESS: 'success',
  FAILED: 'failed',
};

export const CUSTOMER = {
  COMPLETE: 'complete',
  INCOMPLETE: 'incomplete',
};

const condition = ({ id, label, source, actual, passed, evaluated = true, note }) => ({
  id,
  label,
  source,
  actual,
  passed: evaluated ? passed : null,
  evaluated,
  note,
});

const stockCondition = (input, passed) =>
  condition({
    id: 'stock',
    label: 'توفر المخزون',
    source: 'D2',
    actual: input.stock === STOCK.AVAILABLE ? 'متوفر بالكامل' : 'غير متوفر',
    passed,
  });

const paymentCondition = (input, passed, evaluated = true) =>
  condition({
    id: 'payment',
    label: 'حالة الدفع الإلكتروني',
    source: 'الدفع',
    actual: input.payment === PAYMENT.SUCCESS ? 'ناجح' : 'فاشل',
    passed,
    evaluated,
    note: evaluated ? undefined : 'لا تؤثر حالة الدفع عند نفاد المخزون.',
  });

const customerCondition = (input, passed, evaluated = true, note) =>
  condition({
    id: 'customer',
    label: 'بيانات العميل والعنوان',
    source: 'D1',
    actual: input.customer === CUSTOMER.COMPLETE ? 'مكتملة وصحيحة' : 'ناقصة',
    passed,
    evaluated,
    note,
  });

function validate(input) {
  if (!Object.values(STOCK).includes(input?.stock)) {
    throw new Error('قيمة توفر المخزون غير صالحة.');
  }
  if (!Object.values(PAYMENT).includes(input?.payment)) {
    throw new Error('قيمة حالة الدفع غير صالحة.');
  }
  if (!Object.values(CUSTOMER).includes(input?.customer)) {
    throw new Error('قيمة اكتمال بيانات العميل غير صالحة.');
  }
}

/**
 * Evaluates an order using the four business rules in priority order.
 * This function is pure: persistence and presentation are handled by the UI.
 */
export function evaluateOrder(input) {
  validate(input);

  // Rule 1 has absolute priority; payment and address are intentionally skipped.
  if (input.stock === STOCK.UNAVAILABLE) {
    return {
      rule: 1,
      status: 'cancelled',
      tone: 'danger',
      eyebrow: 'الطلب ملغى',
      title: 'إلغاء الطلب وإشعار العميل',
      decision: 'إلغاء الطلب وإشعار العميل بنفاد الكمية',
      action: 'إرسال إشعار نفاد الكمية للعميل',
      explanation:
        'أظهر ملف المنتجات D2 أن المخزون غير متوفر. وبما أن توفر المخزون هو الشرط ذو الأولوية القصوى، فقد انطبقت القاعدة الأولى وأُلغي الطلب مباشرة، دون أن تغيّر حالة الدفع أو اكتمال العنوان هذا القرار.',
      logic: 'المخزون غير متوفر: إلغاء الطلب',
      conditions: [
        stockCondition(input, false),
        paymentCondition(input, null, false),
        customerCondition(
          input,
          null,
          false,
          'لا تؤثر بيانات العنوان عند نفاد المخزون.',
        ),
      ],
    };
  }

  if (input.payment === PAYMENT.FAILED) {
    return {
      rule: 2,
      status: 'payment_pending',
      tone: 'warning',
      eyebrow: 'بانتظار الدفع',
      title: 'تعليق الطلب وإعادة الدفع',
      decision: 'تعليق الطلب للمتابعة وإرسال رابط إعادة الدفع',
      action: 'إرسال رابط إعادة الدفع للعميل',
      explanation:
        'المخزون متوفر بالكامل، لذلك تجاوز النظام شرط الإلغاء. لكن عملية الدفع الإلكتروني فشلت، فانطبقت القاعدة الثانية. سيظل الطلب معلقاً إلى أن يتم الدفع بنجاح، مع إرسال رابط إعادة الدفع للعميل.',
      logic: 'مخزون متوفر + دفع فاشل: تعليق وإعادة الدفع',
      conditions: [
        stockCondition(input, true),
        paymentCondition(input, false),
        customerCondition(
          input,
          null,
          false,
          'لا يُعتمد العنوان قبل معالجة فشل الدفع.',
        ),
      ],
    };
  }

  if (input.customer === CUSTOMER.INCOMPLETE) {
    return {
      rule: 3,
      status: 'address_pending',
      tone: 'info',
      eyebrow: 'بانتظار استكمال البيانات',
      title: 'تعليق الطلب واستكمال العنوان',
      decision: 'تعليق الطلب للمتابعة وطلب استكمال العنوان',
      action: 'طلب استكمال بيانات العنوان من العميل',
      explanation:
        'المخزون متوفر والدفع تم بنجاح، لكن ملف العملاء D1 أظهر أن بيانات العميل أو العنوان ناقصة. لذلك انطبقت القاعدة الثالثة، وتم تعليق الطلب بدلاً من شحنه إلى أن يستكمل العميل البيانات المطلوبة.',
      logic: 'مخزون متوفر + دفع ناجح + عنوان ناقص: تعليق الطلب',
      conditions: [
        stockCondition(input, true),
        paymentCondition(input, true),
        customerCondition(input, false),
      ],
    };
  }

  return {
    rule: 4,
    status: 'confirmed',
    tone: 'success',
    eyebrow: 'الطلب مؤكد',
    title: 'تأكيد الطلب والشحن الفوري',
    decision: 'تأكيد الطلب والشحن الفوري وحجزه في سجل الطلبات (D3)',
    action: 'بدء تجهيز الشحنة وحفظ الطلب في D3',
    explanation:
      'اجتاز الطلب جميع الفحوصات: المخزون متوفر بالكامل في D2، وعملية الدفع ناجحة، وبيانات العميل والعنوان مكتملة وصحيحة في D1. لذلك انطبقت القاعدة الرابعة، ويمكن تأكيد الطلب وشحنه فوراً وحفظه في سجل الطلبات D3.',
      logic: 'مخزون متوفر + دفع ناجح + عنوان مكتمل: تأكيد وشحن',
    conditions: [
      stockCondition(input, true),
      paymentCondition(input, true),
      customerCondition(input, true),
    ],
  };
}
