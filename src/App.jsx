import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BadgeCheck,
  BellRing,
  Box,
  BrainCircuit,
  Check,
  CheckCircle2,
  ChevronLeft,
  CircleCheck,
  CircleX,
  ClipboardCheck,
  Clock3,
  CreditCard,
  Database,
  Download,
  FileCheck2,
  Info,
  Link2,
  MapPin,
  Minus,
  PackageCheck,
  PackageOpen,
  PackageX,
  PawPrint,
  Plus,
  RotateCcw,
  Route,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Truck,
  UserRoundCheck,
  X,
  Zap,
} from 'lucide-react';
import {
  CUSTOMER,
  PAYMENT,
  STOCK,
  evaluateOrder,
} from './lib/decisionEngine';

const STORAGE_KEY = 'meow-d3-confirmed-orders-v1';

const INITIAL_FORM = {
  productName: 'طعام قطط جاف بالدجاج',
  quantity: 2,
  stock: STOCK.AVAILABLE,
  payment: PAYMENT.SUCCESS,
  customer: CUSTOMER.COMPLETE,
};

const PRODUCT_SUGGESTIONS = [
  'طعام قطط جاف بالدجاج',
  'طعام قطط رطب بالسلمون',
  'رمل قطط طبيعي متكتل',
  'فيتامينات ومكملات للقطط',
  'لعبة قطط تفاعلية',
  'سرير قطط مريح',
];

const SCENARIOS = [
  {
    id: 'success',
    label: 'طلب ناجح',
    hint: 'كل الشروط مكتملة',
    icon: CircleCheck,
    tone: 'success',
    values: { ...INITIAL_FORM },
  },
  {
    id: 'stock',
    label: 'مخزون نافد',
    hint: 'اختبار أولوية المخزون',
    icon: PackageX,
    tone: 'danger',
    values: {
      productName: 'رمل قطط طبيعي متكتل',
      quantity: 1,
      stock: STOCK.UNAVAILABLE,
      payment: PAYMENT.SUCCESS,
      customer: CUSTOMER.COMPLETE,
    },
  },
  {
    id: 'payment',
    label: 'فشل دفع',
    hint: 'إعادة رابط الدفع',
    icon: CreditCard,
    tone: 'warning',
    values: {
      productName: 'فيتامينات ومكملات للقطط',
      quantity: 1,
      stock: STOCK.AVAILABLE,
      payment: PAYMENT.FAILED,
      customer: CUSTOMER.COMPLETE,
    },
  },
  {
    id: 'address',
    label: 'عنوان ناقص',
    hint: 'طلب استكمال البيانات',
    icon: MapPin,
    tone: 'info',
    values: {
      productName: 'طعام قطط رطب بالسلمون',
      quantity: 3,
      stock: STOCK.AVAILABLE,
      payment: PAYMENT.SUCCESS,
      customer: CUSTOMER.INCOMPLETE,
    },
  },
];

const RULES = [
  {
    number: 1,
    title: 'نفاد المخزون',
    condition: 'المخزون غير متوفر',
    decision: 'إلغاء الطلب وإشعار العميل بنفاد الكمية',
    icon: PackageX,
    tone: 'danger',
  },
  {
    number: 2,
    title: 'فشل عملية الدفع',
    condition: 'مخزون متوفر + دفع فاشل',
    decision: 'تعليق الطلب وإرسال رابط إعادة الدفع',
    icon: CreditCard,
    tone: 'warning',
  },
  {
    number: 3,
    title: 'بيانات عنوان ناقصة',
    condition: 'متوفر + دفع ناجح + عنوان ناقص',
    decision: 'تعليق الطلب وطلب استكمال العنوان',
    icon: MapPin,
    tone: 'info',
  },
  {
    number: 4,
    title: 'اكتمال جميع الشروط',
    condition: 'متوفر + دفع ناجح + عنوان مكتمل',
    decision: 'تأكيد الطلب والشحن الفوري والحفظ في D3',
    icon: Truck,
    tone: 'success',
  },
];

function readSavedOrders() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    if (!Array.isArray(saved)) return [];
    return saved.filter(
      (order) =>
        order &&
        typeof order.id === 'string' &&
        typeof order.productName === 'string' &&
        Number.isFinite(order.quantity) &&
        typeof order.analyzedAt === 'string',
    );
  } catch {
    return [];
  }
}

function createAnalysis(form) {
  const uniquePart = globalThis.crypto?.randomUUID
    ? globalThis.crypto.randomUUID().slice(0, 6).toUpperCase()
    : Math.random().toString(36).slice(2, 8).toUpperCase();

  return {
    ...evaluateOrder(form),
    id: `MW-${uniquePart}`,
    analyzedAt: new Date().toISOString(),
    input: {
      ...form,
      productName: form.productName.trim(),
      quantity: Number(form.quantity),
    },
  };
}

function formatDate(value) {
  return new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
}

function getStatusIcon(status, props = {}) {
  if (status === 'confirmed') return <PackageCheck {...props} />;
  if (status === 'cancelled') return <PackageX {...props} />;
  if (status === 'payment_pending') return <CreditCard {...props} />;
  return <MapPin {...props} />;
}

function OptionGroup({ name, label, source, icon: Icon, value, options, onChange }) {
  return (
    <fieldset className="option-group">
      <legend>
        <span className="legend-label">
          <Icon size={18} aria-hidden="true" />
          {label}
        </span>
        <span className="data-source">{source}</span>
      </legend>
      <div className="option-grid">
        {options.map((option) => {
          const selected = value === option.value;
          const OptionIcon = option.icon;
          return (
            <label
              key={option.value}
              className={`option-card ${selected ? `selected ${option.tone}` : ''}`}
            >
              <input
                className="sr-only"
                type="radio"
                name={name}
                value={option.value}
                checked={selected}
                onChange={() => onChange(option.value)}
              />
              <span className="option-icon" aria-hidden="true">
                <OptionIcon size={20} strokeWidth={1.8} />
              </span>
              <span className="option-copy">
                <strong>{option.label}</strong>
                <small>{option.hint}</small>
              </span>
              <span className="radio-mark" aria-hidden="true">
                {selected && <Check size={12} strokeWidth={3} />}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

function EmptyResult() {
  return (
    <div className="empty-result">
      <div className="empty-visual" aria-hidden="true">
        <span className="orbit orbit-one" />
        <span className="orbit orbit-two" />
        <span className="empty-spark spark-one" />
        <span className="empty-spark spark-two" />
        <div className="empty-icon">
          <BrainCircuit size={38} strokeWidth={1.5} />
        </div>
      </div>
      <span className="empty-kicker">النتيجة تظهر هنا</span>
      <h2>جاهز لاتخاذ القرار</h2>
      <p>
        راجع بيانات الطلب، ثم اضغط «تحليل واتخاذ القرار»
        <br className="desktop-break" /> لتحصل على نتيجة واضحة وقابلة للتفسير.
      </p>
      <div className="empty-checks">
        <div>
          <span className="mini-source">D2</span>
          <PackageOpen size={18} />
          <span>فحص توفر المخزون</span>
          <Check size={15} className="muted-check" />
        </div>
        <div>
          <span className="mini-source"><CreditCard size={12} /></span>
          <CreditCard size={18} />
          <span>التحقق من حالة الدفع</span>
          <Check size={15} className="muted-check" />
        </div>
        <div>
          <span className="mini-source">D1</span>
          <UserRoundCheck size={18} />
          <span>مراجعة بيانات العميل</span>
          <Check size={15} className="muted-check" />
        </div>
      </div>
      <div className="transparent-note">
        <ShieldCheck size={17} />
        <span>لا صناديق سوداء؛ ستعرف سبب كل قرار.</span>
      </div>
    </div>
  );
}

function DecisionResult({ result, isDirty, onExplain }) {
  return (
    <section className={`card result-card ${result ? 'has-result' : ''}`} aria-live="polite">
      <div className="card-header result-card-header">
        <div className="card-title-group">
          <span className="step-icon result-step-icon"><FileCheck2 size={21} /></span>
          <div>
            <span className="section-kicker">الخطوة 2</span>
            <h2>نتيجة القرار</h2>
          </div>
        </div>
        {result ? (
          <span className={`rule-pill ${result.tone}`}>القاعدة {result.rule}</span>
        ) : (
          <span className="waiting-pill"><Clock3 size={13} /> بانتظار التحليل</span>
        )}
      </div>

      {!result ? (
        <EmptyResult />
      ) : (
        <div className="result-content" key={result.id}>
          {isDirty && (
            <div className="stale-alert" role="status">
              <AlertCircle size={17} />
              <span>تغيّرت بيانات النموذج. أعد التحليل لتحديث هذه النتيجة.</span>
            </div>
          )}

          <div className={`outcome-panel ${result.tone}`}>
            <div className="outcome-topline">
              <span className="outcome-icon">{getStatusIcon(result.status, { size: 29, strokeWidth: 1.8 })}</span>
              <span className="outcome-eyebrow">
                {result.status === 'confirmed' && <BadgeCheck size={15} />}
                {result.eyebrow}
              </span>
            </div>
            <h3>{result.title}</h3>
            <p>{result.decision}</p>
          </div>

          <div className="analyzed-order">
            <div className="analyzed-product-icon"><ShoppingBag size={20} /></div>
            <div className="analyzed-product-copy">
              <span>الطلب الذي تم تحليله</span>
              <strong>{result.input.productName}</strong>
            </div>
            <span className="quantity-badge">الكمية: {result.input.quantity}</span>
          </div>

          <div className="analysis-meta">
            <span><span className="order-hash">#</span><bdi dir="ltr">{result.id}</bdi></span>
            <span><Clock3 size={14} /> {formatDate(result.analyzedAt)}</span>
          </div>

          <div className={`next-action ${result.tone}`}>
            <span className="next-action-icon">
              {result.status === 'confirmed' ? <Truck size={20} /> : result.status === 'cancelled' ? <BellRing size={20} /> : result.status === 'payment_pending' ? <Link2 size={20} /> : <MapPin size={20} />}
            </span>
            <div>
              <span>الإجراء التالي</span>
              <strong>{result.action}</strong>
            </div>
          </div>

          {result.status === 'confirmed' && (
            <div className="saved-note">
              <Database size={16} />
              <span>تم حفظ الطلب تلقائياً في سجل الطلبات</span>
              <b>D3</b>
              <CheckCircle2 size={16} />
            </div>
          )}

          <button type="button" className="xai-button" onClick={onExplain}>
            <span className="xai-icon"><Sparkles size={19} /></span>
            <span>لماذا تم اتخاذ هذا القرار؟ <small>(شرح XAI)</small></span>
            <ChevronLeft size={18} className="xai-arrow" />
          </button>
        </div>
      )}
    </section>
  );
}

function ExplanationDialog({ result, onClose }) {
  const dialogRef = useRef(null);
  const closeButtonRef = useRef(null);

  useEffect(() => {
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
      if (event.key !== 'Tab') return;

      const focusable = dialogRef.current?.querySelectorAll(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      );
      if (!focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
      previousFocus?.focus();
    };
  }, [onClose]);

  return (
    <div
      className="dialog-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="explanation-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="explanation-title"
        ref={dialogRef}
      >
        <header className="dialog-header">
          <div className="dialog-title-wrap">
            <span className="dialog-icon"><BrainCircuit size={25} /></span>
            <div>
              <span className="dialog-kicker">الذكاء الاصطناعي التفسيري · XAI</span>
              <h2 id="explanation-title">لماذا اتُّخذ هذا القرار؟</h2>
            </div>
          </div>
          <button ref={closeButtonRef} type="button" className="icon-button dialog-close" onClick={onClose} aria-label="إغلاق الشرح">
            <X size={21} />
          </button>
        </header>

        <div className="dialog-body">
          <div className={`applied-rule ${result.tone}`}>
            <div className="applied-rule-number">
              <span>القاعدة المنطقية</span>
              <strong>{String(result.rule).padStart(2, '0')}</strong>
              <small>من 04</small>
            </div>
            <div className="applied-rule-copy">
              <span>القاعدة التي انطبقت على هذا الطلب</span>
              <strong>{result.logic}</strong>
            </div>
            <span className="applied-check"><CheckCircle2 size={24} /></span>
          </div>

          <div className="dialog-section-title">
            <div>
              <ClipboardCheck size={19} />
              <h3>تقييم شروط الطلب</h3>
            </div>
            <span>حسب أولوية الفحص</span>
          </div>

          <div className="condition-list">
            {result.conditions.map((item, index) => {
              const state = !item.evaluated ? 'skipped' : item.passed ? 'passed' : 'failed';
              return (
                <div className={`condition-row ${state}`} key={item.id}>
                  <span className="condition-order">{index + 1}</span>
                  <span className="condition-state-icon">
                    {state === 'passed' ? <Check size={20} /> : state === 'failed' ? <X size={20} /> : <Minus size={20} />}
                  </span>
                  <div className="condition-copy">
                    <div className="condition-label-line">
                      <strong>{item.label}</strong>
                      <span className="condition-source">{item.source}</span>
                    </div>
                    <span className="condition-actual">القيمة المسجلة: <b>{item.actual}</b></span>
                    {item.note && <small>{item.note}</small>}
                  </div>
                  <span className={`condition-status ${state}`}>
                    {state === 'passed' ? 'تحقق الشرط' : state === 'failed' ? 'لم يتحقق' : 'لم يدخل في القرار'}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="reasoning-box">
            <div className="reasoning-title"><Sparkles size={18} /><h3>كيف أدت هذه الشروط إلى القرار؟</h3></div>
            <p>{result.explanation}</p>
            <div className={`final-decision-line ${result.tone}`}>
              <span>القرار النهائي</span>
              <strong>{result.decision}</strong>
            </div>
          </div>

          <div className="xai-footnote">
            <Info size={15} />
            <span>هذا الشرح مستخرج مباشرة من محرك القواعد، لتتبع القرار بكل شفافية.</span>
          </div>
        </div>

        <footer className="dialog-footer">
          <button type="button" className="primary-button dialog-done" onClick={onClose}>
            <Check size={18} /> فهمت، إغلاق الشرح
          </button>
        </footer>
      </section>
    </div>
  );
}

function OrdersLog({ orders, onExport }) {
  return (
    <section className="card orders-card" id="orders">
      <div className="orders-header">
        <div className="orders-title-wrap">
          <span className="orders-icon"><Database size={23} /></span>
          <div>
            <div className="orders-title-line">
              <h2>سجل الطلبات المؤكدة</h2>
              <span className="data-source large">D3</span>
            </div>
            <p>تُحفظ هنا تلقائياً الطلبات التي تجتاز جميع الشروط.</p>
          </div>
        </div>
        <div className="orders-actions">
          <span className="orders-count">{orders.length} {orders.length === 1 ? 'طلب' : 'طلبات'}</span>
          <button type="button" className="secondary-button export-button" onClick={onExport} disabled={!orders.length}>
            <Download size={17} /> تصدير CSV
          </button>
        </div>
      </div>

      {!orders.length ? (
        <div className="empty-orders">
          <span><Database size={27} strokeWidth={1.5} /></span>
          <div>
            <strong>السجل جاهز لاستقبال أول طلب</strong>
            <p>جرّب سيناريو «طلب ناجح» وسيظهر الطلب المؤكد هنا مباشرة.</p>
          </div>
        </div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>رقم الطلب</th>
                <th>المنتج</th>
                <th>الكمية</th>
                <th>تاريخ التأكيد</th>
                <th>الحالة</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id}>
                  <td data-label="رقم الطلب"><bdi className="table-order-id" dir="ltr">{order.id}</bdi></td>
                  <td data-label="المنتج"><span className="table-product"><ShoppingBag size={16} />{order.productName}</span></td>
                  <td data-label="الكمية">{order.quantity}</td>
                  <td data-label="تاريخ التأكيد"><span className="table-date">{formatDate(order.analyzedAt)}</span></td>
                  <td data-label="الحالة"><span className="table-status"><CheckCircle2 size={15} /> مؤكد للشحن</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="local-storage-note"><ShieldCheck size={14} /> محفوظ بأمان على هذا الجهاز ومتاح بعد تحديث الصفحة.</div>
    </section>
  );
}

export default function App() {
  const [form, setForm] = useState({ ...INITIAL_FORM });
  const [errors, setErrors] = useState({});
  const [result, setResult] = useState(null);
  const [activeScenario, setActiveScenario] = useState(null);
  const [showExplanation, setShowExplanation] = useState(false);
  const [orders, setOrders] = useState(readSavedOrders);
  const [activeNav, setActiveNav] = useState('workspace');
  const [toast, setToast] = useState(null);
  const closeExplanation = useCallback(() => setShowExplanation(false), []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(orders));
    } catch {
      // The interface remains usable if browser storage is unavailable.
    }
  }, [orders]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const normalizedForm = {
    ...form,
    productName: form.productName.trim(),
    quantity: Number(form.quantity),
  };
  const isDirty = Boolean(
    result && JSON.stringify(result.input) !== JSON.stringify(normalizedForm),
  );

  const updateField = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setActiveScenario(null);
  };

  const changeQuantity = (amount) => {
    const current = Number(form.quantity) || 1;
    updateField('quantity', Math.min(999, Math.max(1, current + amount)));
  };

  const analyze = (orderForm = form, scenarioLabel = null) => {
    const nextErrors = {};
    if (!orderForm.productName.trim()) nextErrors.productName = 'أدخل اسم المنتج أولاً.';
    const quantity = Number(orderForm.quantity);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 999) {
      nextErrors.quantity = 'أدخل كمية صحيحة بين 1 و999.';
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    const analysis = createAnalysis(orderForm);
    setResult(analysis);
    setShowExplanation(false);

    if (analysis.status === 'confirmed') {
      const savedOrder = {
        id: analysis.id,
        productName: analysis.input.productName,
        quantity: analysis.input.quantity,
        analyzedAt: analysis.analyzedAt,
      };
      setOrders((current) => [savedOrder, ...current].slice(0, 100));
      setToast({ tone: 'success', message: 'تم تأكيد الطلب وحفظه في سجل D3 بنجاح.' });
    } else {
      setToast({
        tone: analysis.tone,
        message: scenarioLabel
          ? `تم تطبيق سيناريو «${scenarioLabel}» وتحليل الطلب.`
          : 'اكتمل التحليل. راجع القرار والإجراء التالي.',
      });
    }

    if (window.innerWidth < 980) {
      window.setTimeout(() => {
        document.querySelector('.result-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 80);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    analyze();
  };

  const applyScenario = (scenario) => {
    const values = { ...scenario.values };
    setForm(values);
    setErrors({});
    setActiveScenario(scenario.id);
    analyze(values, scenario.label);
  };

  const resetForm = () => {
    setForm({ ...INITIAL_FORM });
    setErrors({});
    setResult(null);
    setActiveScenario(null);
    setShowExplanation(false);
    setToast({ tone: 'neutral', message: 'تمت إعادة النموذج إلى بيانات المثال.' });
  };

  const exportOrders = () => {
    if (!orders.length) return;
    const rows = [
      ['رقم الطلب', 'المنتج', 'الكمية', 'تاريخ التأكيد', 'الحالة'],
      ...orders.map((order) => [
        order.id,
        order.productName,
        order.quantity,
        formatDate(order.analyzedAt),
        'مؤكد للشحن',
      ]),
    ];
    const escapeCell = (value) => {
      let text = String(value);
      if (/^[=+\-@]/.test(text)) text = `'${text}`;
      return `"${text.replace(/"/g, '""')}"`;
    };
    const csv = `\uFEFF${rows.map((row) => row.map(escapeCell).join(',')).join('\n')}`;
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'D3-confirmed-orders.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setToast({ tone: 'success', message: 'تم تصدير سجل الطلبات بصيغة CSV.' });
  };

  return (
    <div className="app-shell" id="top">
      <header className="topbar">
        <div className="topbar-inner">
          <a className="brand" href="#top" aria-label="مِياو - الصفحة الرئيسية">
            <span className="brand-mark"><PawPrint size={26} strokeWidth={1.8} /></span>
            <span className="brand-copy"><strong>مِياو</strong><small>نظام دعم القرار</small></span>
          </a>
          <nav className="main-nav" aria-label="التنقل الرئيسي">
            <a href="#workspace" className={activeNav === 'workspace' ? 'active' : ''} onClick={() => setActiveNav('workspace')}>لوحة القرار</a>
            <a href="#rules" className={activeNav === 'rules' ? 'active' : ''} onClick={() => setActiveNav('rules')}>قواعد النظام</a>
            <a href="#orders" className={activeNav === 'orders' ? 'active' : ''} onClick={() => setActiveNav('orders')}>
              سجل الطلبات
              {orders.length > 0 && <span>{orders.length}</span>}
            </a>
          </nav>
          <div className="system-status"><span className="status-dot" /><span>النظام يعمل بكفاءة</span><ShieldCheck size={17} /></div>
        </div>
      </header>

      <main className="main-content">
        <section className="hero" aria-labelledby="page-title">
          <div className="hero-copy">
            <div className="hero-eyebrow"><Sparkles size={15} /> مساعدك الذكي لتأكيد الطلبات</div>
            <h1 id="page-title">كل طلب له <span>قرار واضح.</span></h1>
            <p>حلّل المخزون والدفع وبيانات العميل في لحظة، واتخذ الإجراء الصحيح بثقة وشفافية.</p>
          </div>
          <div className="engine-status-card">
            <span className="engine-icon"><BrainCircuit size={26} strokeWidth={1.6} /></span>
            <div className="engine-copy">
              <span>محرك القواعد المنطقية</span>
              <strong><i /> جاهز للتحليل</strong>
            </div>
            <div className="engine-stats">
              <span><b>4</b> قواعد</span>
              <i />
              <span><b>3</b> مصادر بيانات</span>
            </div>
          </div>
        </section>

        <section className="scenarios-section" aria-labelledby="scenarios-title">
          <div className="scenarios-heading">
            <div><Zap size={17} /><h2 id="scenarios-title">سيناريوهات جاهزة للتجربة السريعة</h2></div>
            <span>اختَر حالة وسيظهر القرار فوراً</span>
          </div>
          <div className="scenario-grid">
            {SCENARIOS.map((scenario) => {
              const Icon = scenario.icon;
              return (
                <button
                  type="button"
                  key={scenario.id}
                  className={`scenario-button ${scenario.tone} ${activeScenario === scenario.id ? 'active' : ''}`}
                  onClick={() => applyScenario(scenario)}
                  aria-pressed={activeScenario === scenario.id}
                >
                  <span className="scenario-icon"><Icon size={20} strokeWidth={1.8} /></span>
                  <span className="scenario-copy"><strong>{scenario.label}</strong><small>{scenario.hint}</small></span>
                  <ChevronLeft size={16} className="scenario-arrow" />
                </button>
              );
            })}
          </div>
        </section>

        <div className="workspace" id="workspace">
          <section className="card form-card">
            <div className="card-header">
              <div className="card-title-group">
                <span className="step-icon"><ClipboardCheck size={21} /></span>
                <div><span className="section-kicker">الخطوة 1</span><h2>بيانات الطلب</h2></div>
              </div>
              <button type="button" className="reset-button" onClick={resetForm}><RotateCcw size={15} /> إعادة تعيين</button>
            </div>

            <form onSubmit={handleSubmit} noValidate>
              <div className="product-row">
                <div className={`field product-field ${errors.productName ? 'has-error' : ''}`}>
                  <label htmlFor="productName">اسم المنتج</label>
                  <div className="input-shell">
                    <ShoppingBag size={19} />
                    <input
                      id="productName"
                      type="text"
                      list="product-suggestions"
                      value={form.productName}
                      onChange={(event) => updateField('productName', event.target.value)}
                      placeholder="مثال: طعام قطط جاف"
                      autoComplete="off"
                      aria-invalid={Boolean(errors.productName)}
                      aria-describedby={errors.productName ? 'product-error' : undefined}
                    />
                    <datalist id="product-suggestions">
                      {PRODUCT_SUGGESTIONS.map((product) => <option key={product} value={product} />)}
                    </datalist>
                  </div>
                  {errors.productName && <span className="field-error" id="product-error"><AlertCircle size={13} />{errors.productName}</span>}
                </div>

                <div className={`field quantity-field ${errors.quantity ? 'has-error' : ''}`}>
                  <label htmlFor="quantity">الكمية المطلوبة</label>
                  <div className="quantity-control">
                    <button type="button" onClick={() => changeQuantity(1)} aria-label="زيادة الكمية" disabled={Number(form.quantity) >= 999}><Plus size={17} /></button>
                    <input
                      id="quantity"
                      type="number"
                      min="1"
                      max="999"
                      step="1"
                      inputMode="numeric"
                      value={form.quantity}
                      onChange={(event) => updateField('quantity', event.target.value)}
                      onBlur={() => {
                        if (form.quantity !== '' && Number.isFinite(Number(form.quantity))) {
                          updateField('quantity', Math.min(999, Math.max(1, Math.round(Number(form.quantity)))));
                        }
                      }}
                      aria-invalid={Boolean(errors.quantity)}
                    />
                    <button type="button" onClick={() => changeQuantity(-1)} aria-label="إنقاص الكمية" disabled={Number(form.quantity) <= 1}><Minus size={17} /></button>
                  </div>
                  {errors.quantity && <span className="field-error"><AlertCircle size={13} />{errors.quantity}</span>}
                </div>
              </div>

              <div className="form-divider" />

              <OptionGroup
                name="stock"
                label="توفر المخزون"
                source="ملف المنتجات D2"
                icon={Box}
                value={form.stock}
                onChange={(value) => updateField('stock', value)}
                options={[
                  { value: STOCK.AVAILABLE, label: 'متوفر بالكامل', hint: 'الكمية جاهزة للشحن', icon: PackageCheck, tone: 'success' },
                  { value: STOCK.UNAVAILABLE, label: 'غير متوفر', hint: 'المخزون لا يكفي للطلب', icon: PackageX, tone: 'danger' },
                ]}
              />

              <OptionGroup
                name="payment"
                label="حالة الدفع الإلكتروني"
                source="بوابة الدفع"
                icon={CreditCard}
                value={form.payment}
                onChange={(value) => updateField('payment', value)}
                options={[
                  { value: PAYMENT.SUCCESS, label: 'ناجح', hint: 'تمت عملية الدفع بنجاح', icon: CheckCircle2, tone: 'success' },
                  { value: PAYMENT.FAILED, label: 'فاشل', hint: 'لم تكتمل عملية الدفع', icon: CircleX, tone: 'danger' },
                ]}
              />

              <OptionGroup
                name="customer"
                label="اكتمال بيانات العميل والعنوان"
                source="ملف العملاء D1"
                icon={UserRoundCheck}
                value={form.customer}
                onChange={(value) => updateField('customer', value)}
                options={[
                  { value: CUSTOMER.COMPLETE, label: 'مكتملة وصحيحة', hint: 'بيانات الشحن جاهزة', icon: UserRoundCheck, tone: 'success' },
                  { value: CUSTOMER.INCOMPLETE, label: 'ناقصة', hint: 'تحتاج إلى استكمال', icon: MapPin, tone: 'warning' },
                ]}
              />

              <button type="submit" className="primary-button analyze-button">
                <BrainCircuit size={21} />
                <span>تحليل واتخاذ القرار</span>
                <ArrowLeft size={19} />
              </button>
              <div className="form-assurance"><ShieldCheck size={14} /> لن يتم التأكيد إلا بعد اجتياز جميع الشروط.</div>
            </form>
          </section>

          <DecisionResult result={result} isDirty={isDirty} onExplain={() => setShowExplanation(true)} />
        </div>

        <section className="rules-section" id="rules" aria-labelledby="rules-title">
          <div className="section-heading">
            <div>
              <span className="section-eyebrow"><Route size={15} /> منطق واضح من البداية للنهاية</span>
              <h2 id="rules-title">أربع قواعد. لا قرارات غامضة.</h2>
              <p>يفحص المحرك الشروط بالترتيب، ويتوقف عند أول قاعدة تنطبق على الطلب.</p>
            </div>
            <span className="priority-note"><Zap size={15} /> القاعدة 1 لها الأولوية القصوى</span>
          </div>
          <div className="rules-grid">
            {RULES.map((rule) => {
              const Icon = rule.icon;
              return (
                <article className={`rule-card ${rule.tone} ${result?.rule === rule.number ? 'current' : ''}`} key={rule.number}>
                  {result?.rule === rule.number && <span className="current-rule-label"><Check size={11} /> القاعدة المطبقة</span>}
                  <div className="rule-card-header">
                    <span className="rule-icon"><Icon size={20} /></span>
                    <span className="rule-number">0{rule.number}</span>
                  </div>
                  <h3>{rule.title}</h3>
                  <div className="rule-condition"><span>إذا</span>{rule.condition}</div>
                  <div className="rule-decision"><ArrowLeft size={15} /><span>{rule.decision}</span></div>
                </article>
              );
            })}
          </div>
          <div className="data-legend">
            <span className="data-legend-title">مصادر بيانات القرار:</span>
            <span><b>D1</b> بيانات العملاء والعناوين</span>
            <i />
            <span><b>D2</b> ملف المنتجات والمخزون</span>
            <i />
            <span><b>D3</b> سجل الطلبات المؤكدة</span>
          </div>
        </section>

        <OrdersLog orders={orders} onExport={exportOrders} />
      </main>

      <footer className="footer">
        <div className="footer-inner">
          <div className="footer-brand"><PawPrint size={18} /><strong>مِياو</strong><span>قرارات موثوقة لمتجر أكثر كفاءة.</span></div>
          <span className="footer-note"><ShieldCheck size={14} /> قواعد حتمية · شرح كامل لكل نتيجة</span>
        </div>
      </footer>

      {showExplanation && result && (
        <ExplanationDialog result={result} onClose={closeExplanation} />
      )}

      {toast && (
        <div className={`toast ${toast.tone}`} role="status">
          <span className="toast-icon">{toast.tone === 'success' ? <CheckCircle2 size={20} /> : toast.tone === 'danger' ? <CircleX size={20} /> : <Info size={20} />}</span>
          <span>{toast.message}</span>
          <button type="button" onClick={() => setToast(null)} aria-label="إغلاق التنبيه"><X size={16} /></button>
        </div>
      )}
    </div>
  );
}
