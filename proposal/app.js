/* Mijdaf proposal page logic: gate, language, explorer, data flow, dashboard, cost, present mode. */
(function () {
  'use strict';
  // ---------- Settings you can change ----------
  const CONFIG = {
    // SHA-256 of the gate password. Default password: Mijdaf@2026
    passwordHash: '24e4cbe0f9ee845ac2e23d375d6cb44f9f5bf948e1b6668fed6bd7886dcebbaa',
    contactPhone: '', // fill in to activate "Book a site visit", e.g. '+966 5X XXX XXXX'
  };

  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  let lang = 'en';
  const L = o => (o && typeof o === 'object' && 'en' in o) ? (o[lang] || o.en) : o;
  const fmt = n => n.toLocaleString('en-US');

  /* ================= Language ================= */
  function applyLang(next) {
    lang = next;
    document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    $$('[data-ar]').forEach(el => {
      if (el.dataset.en === undefined) el.dataset.en = el.innerHTML;
      el.innerHTML = lang === 'ar' ? el.dataset.ar : el.dataset.en;
    });
    $$('[data-lang-toggle]').forEach(b => b.textContent = lang === 'ar' ? 'English' : 'عربي');
    document.title = lang === 'ar' ? 'مجداف العربية · نظام حوكمة نقل المياه بالصهاريج' : 'Mijdaf Al Arabia · Water Tanker Custody System';
    try { localStorage.setItem('mj-lang', lang); } catch (e) { }
    renderAll();
  }
  $$('[data-lang-toggle]').forEach(b => b.addEventListener('click', () => applyLang(lang === 'ar' ? 'en' : 'ar')));

  /* ================= Gate ================= */
  async function sha256(s) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
  }
  function unlock() {
    $('#gate').hidden = true; document.body.classList.remove('locked');
    try { sessionStorage.setItem('mj-ok', '1'); } catch (e) { }
    start();
  }
  $('#gate-form').addEventListener('submit', async e => {
    e.preventDefault();
    const pw = $('#gate-pw').value, ok = (await sha256(pw)) === CONFIG.passwordHash;
    if (ok) return unlock();
    $('#gate-err').textContent = lang === 'ar' ? 'كلمة المرور غير صحيحة. حاول مرة أخرى.' : 'That password didn’t match. Please try again.';
    const f = $('#gate-form'); f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake');
  });

  /* ================= Data ================= */
  const P = (lo, hi) => ({ lo, hi });
  // m: which measurement point a part belongs to (used by "Measure at"); parts without m are always installed
  const PARTS = [
    // Station
    { id: 'anpr', group: 'station', on: 'station', at: [6, 4.5, -4.2], name: { en: 'ANPR camera', ar: 'كاميرا قراءة اللوحات' }, desc: { en: 'Reads the plate as the tanker reaches the gate. It must match the order before anything opens.', ar: 'تقرأ لوحة الصهريج عند وصوله إلى البوابة، ويجب أن تطابق الطلب قبل فتح أي شيء.' }, where: { en: 'On a pole at the gate, about 4 m up, facing incoming tankers.', ar: 'على عمود عند البوابة بارتفاع 4 أمتار تقريبًا، باتجاه الصهاريج القادمة.' }, connects: [{ en: 'Station PLC, Ethernet', ar: 'وحدة التحكم، إيثرنت' }, { en: 'Platform, via the gateway', ar: 'المنصة عبر البوابة' }], spec: ['Hikvision ANPR', 'IR night'], price: P(2739, 2949) },
    { id: 'rfid', group: 'station', on: 'station', at: [4.5, 5.9, 0], name: { en: 'UHF RFID reader', ar: 'قارئ RFID' }, desc: { en: 'Reads the tag on the windscreen: the second, independent identity check.', ar: 'يقرأ البطاقة على الزجاج الأمامي، وهي التحقق المستقل الثاني من الهوية.' }, where: { en: 'Under the canopy beam, above the fill lane.', ar: 'أسفل عارضة المظلة، فوق مسار التعبئة.' }, connects: [{ en: 'Station PLC, RS-485', ar: 'وحدة التحكم، RS-485' }, { en: 'RFID windscreen tag, radio', ar: 'بطاقة الزجاج، لاسلكي' }], spec: ['UHF', 'RS-485'], price: P(1030, 1583) },
    { id: 'meter', group: 'station', on: 'station', m: 'station', at: [0, 5.6, -2.2], name: { en: 'DN100 electromagnetic flow meter', ar: 'عداد تدفق كهرومغناطيسي DN100' }, desc: { en: 'Counts every litre loaded, with no moving parts to wear or tamper with.', ar: 'يعدّ كل لتر يُعبأ، دون أجزاء متحركة تتآكل أو يُعبث بها.' }, where: { en: 'On the fill pipe above the bay, before the valve.', ar: 'على أنبوب التعبئة فوق المسار، قبل الصمام.' }, connects: [{ en: 'Station PLC, Modbus and pulse', ar: 'وحدة التحكم، Modbus ونبضات' }], spec: ['±0.5%', 'Modbus / pulse'], price: P(3100, 6500) },
    { id: 'valve', group: 'station', on: 'station', m: 'station', at: [0, 5.6, -.6], name: { en: 'Motorised valve DN100', ar: 'صمام آلي DN100' }, desc: { en: 'Opens only for an authorised order and shuts at the exact quantity.', ar: 'يُفتح فقط لطلب مصرّح به، ويُغلق عند الكمية المطلوبة بالضبط.' }, where: { en: 'On the fill pipe, just after the meter.', ar: 'على أنبوب التعبئة بعد العداد مباشرة.' }, connects: [{ en: 'Station PLC, control signal', ar: 'وحدة التحكم، إشارة تحكم' }], spec: ['batch stop', 'fails closed'], price: P(1100, 2900) },
    { id: 'panel', group: 'station', on: 'station', at: [3.2, 1.6, -4.6], name: { en: 'Control panel: PLC, HMI and UPS', ar: 'لوحة التحكم: PLC وشاشة ومزود طاقة احتياطي' }, desc: { en: 'Siemens S7-1200 runs the fill locally, even with no internet. Cooled stainless IP66 enclosure with DC UPS.', ar: 'وحدة Siemens S7-1200 تدير التعبئة محليًا حتى دون إنترنت، داخل خزانة مبرّدة IP66 مع طاقة احتياطية.' }, where: { en: 'Beside the bay, in a shaded spot near power.', ar: 'بجانب المسار، في مكان مظلل قريب من الكهرباء.' }, connects: [{ en: 'All station devices', ar: 'كل أجهزة المحطة' }, { en: '5G gateway', ar: 'بوابة 5G' }], spec: ['S7-1200', 'IP66', 'UPS'], priceText: { en: 'PLC SAR 1,886 · HMI 651–1,500 · panel and UPS 6,000–10,000', ar: 'PLC ‏1,886 · الشاشة 651–1,500 · الخزانة والطاقة 6,000–10,000 ريال' } },
    { id: 'gw5g', group: 'station', on: 'station', at: [3.2, 3.15, -4.6], name: { en: '5G industrial IoT gateway', ar: 'بوابة إنترنت الأشياء 5G' }, desc: { en: 'Sends station readings to the platform and holds them if the network drops.', ar: 'ترسل قراءات المحطة إلى المنصة وتحتفظ بها إذا انقطعت الشبكة.' }, where: { en: 'On top of the control panel.', ar: 'أعلى لوحة التحكم.' }, connects: [{ en: 'Station PLC, Ethernet', ar: 'وحدة التحكم، إيثرنت' }, { en: 'Platform, 5G / 4G', ar: 'المنصة، 5G / 4G' }], spec: ['dual SIM', 'buffers offline'], price: P(2200, 3500) },
    { id: 'barrier', group: 'station', on: 'station', at: [5.6, 1.4, 3.4], name: { en: 'Boom barrier', ar: 'حاجز البوابة' }, desc: { en: 'Stays down until plate, tag and order agree.', ar: 'يبقى مغلقًا حتى تتطابق اللوحة والبطاقة والطلب.' }, where: { en: 'At the bay exit.', ar: 'عند مخرج المسار.' }, connects: [{ en: 'Station PLC', ar: 'وحدة التحكم' }], spec: ['Hikvision'], price: P(2649, 2649) },
    { id: 'seat', group: 'station', on: 'station', m: 'station', at: [0, 4.1, 0], name: { en: 'Hatch and chute seat sensors', ar: 'حساسات تثبيت الفتحة والذراع' }, desc: { en: 'The valve refuses to open unless the filling arm is seated in the hatch.', ar: 'لا يُفتح الصمام إلا إذا كانت ذراع التعبئة مثبتة في الفتحة.' }, where: { en: 'On the filling arm.', ar: 'على ذراع التعبئة.' }, connects: [{ en: 'Station PLC, interlock', ar: 'وحدة التحكم، قفل أمان' }], spec: ['interlock'], price: P(150, 300) },
    { id: 'cv', group: 'station', on: 'station', at: [-4.5, 6, 3.9], name: { en: 'Computer-vision camera', ar: 'كاميرا الرؤية الحاسوبية' }, desc: { en: 'Watches the bay for spills, sprays, open outlets and people in the safety zone, and acts in seconds.', ar: 'تراقب المنصة لرصد الانسكاب والرش والمخارج المفتوحة ووجود أشخاص في منطقة الأمان، وتتصرف خلال ثوانٍ.' }, where: { en: 'On a canopy corner, looking down on the bay.', ar: 'على زاوية المظلة، مطلة على المسار.' }, connects: [{ en: 'Edge AI box, then the PLC', ar: 'جهاز الذكاء الطرفي ثم وحدة التحكم' }], spec: ['edge AI', 'optional'], optional: true },
    // Tanker
    { id: 'gps', group: 'tanker', on: 'tanker', at: [3.55, 4.2, 0], name: { en: 'GPS tracker', ar: 'جهاز تتبع GPS' }, desc: { en: 'Live position, route, speed and stops. CST-approved and WASL-ready.', ar: 'الموقع المباشر والمسار والسرعة والتوقفات. معتمد ومتوافق مع منصة وصل.' }, where: { en: 'Behind the dashboard, antenna on the cab roof.', ar: 'خلف لوحة القيادة، والهوائي على سقف المقصورة.' }, connects: [{ en: 'Tanker gateway', ar: 'بوابة الصهريج' }, { en: 'WASL, where required', ar: 'منصة وصل عند الحاجة' }], spec: ['Teltonika', 'WASL'], price: P(454, 893) },
    { id: 'radar', group: 'tanker', on: 'tanker', m: 'tanker', at: [-2.6, 3.9, 0], name: { en: 'Radar tank-level sensor', ar: 'حساس رادار لمستوى الخزان' }, desc: { en: 'Measures what the tanker carries and spots any drop on the road.', ar: 'يقيس ما يحمله الصهريج ويرصد أي انخفاض في الطريق.' }, where: { en: 'On top of the tank, looking down.', ar: 'أعلى الخزان، موجّه إلى الأسفل.' }, connects: [{ en: 'Tanker gateway, RS-485', ar: 'بوابة الصهريج، RS-485' }], spec: ['non-contact'], price: P(1200, 2500) },
    { id: 'tds', group: 'tanker', on: 'tanker', at: [1.2, 3.85, 0], name: { en: 'TDS purity sensor', ar: 'حساس نقاء المياه TDS' }, desc: { en: 'A jump in dissolved solids means water was topped up; the outlet stays locked.', ar: 'ارتفاع الأملاح الذائبة يعني إضافة مياه، فيبقى المخرج مغلقًا.' }, where: { en: 'Inside the tank, near the outlet line.', ar: 'داخل الخزان، قرب خط المخرج.' }, connects: [{ en: 'Tanker gateway, RS-485', ar: 'بوابة الصهريج، RS-485' }], spec: ['RS-485'], price: P(600, 1152) },
    { id: 'hatch', group: 'tanker', on: 'tanker', at: [-.85, 4.25, 0], name: { en: 'Hatch and outlet-valve sensors', ar: 'حساسات الفتحة وصمام المخرج' }, desc: { en: 'Any opening away from the station or the client site raises an alarm.', ar: 'أي فتح بعيدًا عن المحطة أو موقع العميل يطلق إنذارًا.' }, where: { en: 'On the roof hatch and the outlet valve.', ar: 'على الفتحة العلوية وصمام المخرج.' }, connects: [{ en: 'Tanker gateway, digital input', ar: 'بوابة الصهريج، مدخل رقمي' }], spec: ['2 per tanker'], price: P(100, 200), per: { en: 'per sensor', ar: 'للحساس' } },
    { id: 'dn80', group: 'tanker', on: 'tanker', m: 'tanker', at: [-4.35, 1.5, .55], name: { en: 'DN80 battery outlet meter', ar: 'عداد مخرج DN80 بالبطارية' }, desc: { en: 'Counts every litre delivered, without mains power.', ar: 'يعدّ كل لتر يُسلَّم دون كهرباء خارجية.' }, where: { en: 'On the outlet pipe at the rear, in a sealed housing.', ar: 'على أنبوب المخرج في الخلف، داخل غلاف مختوم.' }, connects: [{ en: 'Tanker gateway, pulse or Modbus', ar: 'بوابة الصهريج، نبضات أو Modbus' }], spec: ['battery', 'sealed'], price: P(5000, 9000) },
    { id: 'lock', group: 'tanker', on: 'tanker', m: 'tanker', at: [-4.35, 1.45, -.6], name: { en: 'Outlet lock valve', ar: 'صمام قفل المخرج' }, desc: { en: 'Unlocks only inside the client’s geofence, after the client confirms.', ar: 'لا يُفتح إلا داخل النطاق الجغرافي للعميل وبعد تأكيده.' }, where: { en: 'On the outlet, after the meter.', ar: 'على المخرج بعد العداد.' }, connects: [{ en: 'Tanker gateway, control signal', ar: 'بوابة الصهريج، إشارة تحكم' }], spec: ['geofenced'], price: P(1000, 1500) },
    { id: 'gw4g', group: 'tanker', on: 'tanker', at: [2.3, 1.4, 1.25], name: { en: '4G tanker gateway', ar: 'بوابة 4G للصهريج' }, desc: { en: 'Collects every sensor and buffers readings when coverage drops.', ar: 'تجمع قراءات كل الحساسات وتحفظها عند ضعف التغطية.' }, where: { en: 'In a sealed box on the chassis.', ar: 'في صندوق مختوم على الهيكل.' }, connects: [{ en: 'All tanker sensors', ar: 'كل حساسات الصهريج' }, { en: 'Platform, 4G', ar: 'المنصة، 4G' }], spec: ['store-and-forward'], price: P(985, 985) },
    { id: 'dashcam', group: 'tanker', on: 'tanker', at: [4.9, 3.0, 0], name: { en: 'Dual dashcam', ar: 'كاميرا مزدوجة' }, desc: { en: 'Front and rear video, stored on the truck as evidence.', ar: 'فيديو أمامي وخلفي يُحفظ على الصهريج كدليل.' }, where: { en: 'Windscreen and rear of the tank.', ar: 'الزجاج الأمامي وخلف الخزان.' }, connects: [{ en: 'Local storage', ar: 'تخزين محلي' }], spec: ['local storage'], price: P(650, 1200) },
    { id: 'driverid', group: 'tanker', on: 'tanker', at: [3.6, 2.2, -1.3], name: { en: 'Driver ID reader', ar: 'قارئ هوية السائق' }, desc: { en: 'Links every trip to the driver who made it.', ar: 'يربط كل رحلة بالسائق الذي نفذها.' }, where: { en: 'On the dashboard, by the driver.', ar: 'على لوحة القيادة بجانب السائق.' }, connects: [{ en: 'GPS tracker', ar: 'جهاز التتبع' }], spec: ['token'], price: P(250, 500) },
    { id: 'tag', group: 'tanker', on: 'tanker', at: [4.9, 2.1, .85], name: { en: 'RFID windscreen tag', ar: 'بطاقة RFID على الزجاج' }, desc: { en: 'The tanker’s second identity, read at the gate.', ar: 'الهوية الثانية للصهريج، تُقرأ عند البوابة.' }, where: { en: 'Inside the windscreen, lower corner.', ar: 'داخل الزجاج الأمامي، في الزاوية السفلية.' }, connects: [{ en: 'Station RFID reader, radio', ar: 'قارئ المحطة، لاسلكي' }], spec: ['tamper-evident'], price: P(37.5, 75), per: { en: 'per tag', ar: 'للبطاقة' } },
    // Site
    { id: 'nbiot', group: 'site', on: 'site', m: 'site', at: [0, 5.9, -5], name: { en: 'Receiving-tank sensor', ar: 'حساس خزان العميل' }, desc: { en: 'Battery NB-IoT level sensor that confirms the client’s tank actually rose.', ar: 'حساس مستوى بالبطارية عبر NB-IoT يؤكد ارتفاع مستوى خزان العميل فعليًا.' }, where: { en: 'On top of the client’s tank.', ar: 'أعلى خزان العميل.' }, connects: [{ en: 'Platform, NB-IoT network', ar: 'المنصة، شبكة NB-IoT' }], spec: ['NB-IoT', 'battery'], price: P(1850, 3300) },
    { id: 'geofence', group: 'site', on: 'site', at: [-8.8, .2, 0], name: { en: 'Delivery geofence', ar: 'النطاق الجغرافي للتسليم' }, desc: { en: 'A virtual fence around each client site. The outlet can only open inside it.', ar: 'سياج افتراضي حول كل موقع عميل، ولا يُفتح المخرج إلا داخله.' }, where: { en: 'Drawn on the map; nothing is installed.', ar: 'يُرسم على الخريطة دون تركيب أي جهاز.' }, connects: [{ en: 'GPS tracker and outlet lock', ar: 'جهاز التتبع وقفل المخرج' }], spec: ['software'], software: true },
    { id: 'receipt', group: 'site', on: 'site', at: [3.5, 3.8, 4.2], name: { en: 'Client app and digital receipt', ar: 'تطبيق العميل والإيصال الرقمي' }, desc: { en: 'The client confirms the tank is ready, watches the litres and gets a receipt.', ar: 'يؤكد العميل جاهزية الخزان، ويتابع اللترات، ويستلم إيصالًا.' }, where: { en: 'On the client’s phone.', ar: 'على هاتف العميل.' }, connects: [{ en: 'Platform', ar: 'المنصة' }], spec: ['AR · EN'], software: true },
    // Platform
    { id: 'platform', group: 'platform', on: 'platform', at: [1.5, 12, -3], name: { en: 'Mijdaf platform, hosted in Saudi Arabia', ar: 'منصة مجداف، مستضافة في المملكة' }, desc: { en: 'Reconciles every trip, raises alerts, and serves the dashboard, apps, reports and APIs.', ar: 'تطابق كل رحلة، وتطلق التنبيهات، وتخدم لوحة التحكم والتطبيقات والتقارير والواجهات البرمجية.' }, where: { en: 'A Saudi cloud region or your own server.', ar: 'منطقة سحابية سعودية أو خادمك الخاص.' }, connects: [{ en: 'Every gateway and app', ar: 'كل البوابات والتطبيقات' }, { en: 'ERP, WASL, SWA feeds', ar: 'ERP ووصل والهيئة' }], spec: ['KSA', 'MQTT', 'API'], software: true },
  ];
  const GROUPS = { station: { en: 'Filling station', ar: 'محطة التعبئة' }, tanker: { en: 'Tanker', ar: 'الصهريج' }, site: { en: 'Client site', ar: 'موقع العميل' }, platform: { en: 'Platform', ar: 'المنصة' } };
  const STRATEGIES = { station: { en: 'Filling station only', ar: 'محطة التعبئة فقط' }, tanker: { en: 'On each tanker', ar: 'على كل صهريج' }, site: { en: 'At the receiving tank', ar: 'عند خزان العميل' }, all: { en: 'All three', ar: 'الثلاثة معًا' } };
  const SCENARIOS = {
    trip: { name: { en: 'A full trip', ar: 'رحلة كاملة' }, steps: [
      { en: 'The tanker drives into the station zone', ar: 'الصهريج يدخل نطاق المحطة' },
      { en: 'Camera and tag confirm TNK-07 and driver 114', ar: 'الكاميرا والبطاقة تؤكدان TNK-07 والسائق 114' },
      { en: 'Filling: the station meter counts every litre and stops at the order', ar: 'التعبئة: عداد المحطة يحسب كل لتر ويتوقف عند الكمية المطلوبة' },
      { en: 'On the road: position, level and hatch every few seconds', ar: 'في الطريق: الموقع والمستوى والفتحة كل بضع ثوانٍ' },
      { en: 'Inside the client’s geofence; the outlet unlocks', ar: 'داخل نطاق العميل، ويُفتح المخرج' },
      { en: 'Delivering: the outlet meter counts into the client’s tank', ar: 'التسليم: عداد المخرج يحسب داخل خزان العميل' },
      { en: 'Meters agree; the digital receipt is sent', ar: 'تطابقت العدادات وأُرسل الإيصال الرقمي' }] },
    theft: { name: { en: 'Off-route discharge', ar: 'تفريغ خارج المسار' }, steps: [
      { en: 'TNK-07 leaves the station with a full load', ar: 'TNK-07 يغادر المحطة بحمولة كاملة' },
      { en: 'It stops away from every approved site', ar: 'يتوقف بعيدًا عن كل المواقع المعتمدة' },
      { en: 'The outlet stays locked outside the geofence', ar: 'المخرج يبقى مغلقًا خارج النطاق' },
      { en: 'Operations are alerted within seconds', ar: 'يُبلَّغ فريق العمليات خلال ثوانٍ' }] },
    leak: { name: { en: 'Night-time leak', ar: 'تسرب ليلي' }, steps: [
      { en: '02:14 · station closed, nobody in the bay', ar: '02:14 · المحطة مغلقة ولا أحد في المسار' },
      { en: 'The station meter still shows a flow', ar: 'عداد المحطة ما زال يسجل تدفقًا' },
      { en: 'Night-time flow alert: possible leak', ar: 'تنبيه تدفق ليلي: تسرب محتمل' }] },
  };
  const ALERTS = {
    theft: { en: 'Outlet held outside the geofence · TNK-07', ar: 'المخرج مغلق خارج النطاق · TNK-07' },
    leak: { en: 'Night-time flow at Station A', ar: 'تدفق ليلي في المحطة أ' },
  };

  /* ================= Explorer ================= */
  let ex = null, picked = null, exGroup = 'all', strategy = 'all', running = null, runStep = 0, lastAlert = null, hudVals = { station: 0, tanker: 0, speed: 0 };
  const installed = p => !p.m || strategy === 'all' || p.m === strategy;
  function priceLine(p) {
    if (p.software) return L({ en: 'Software · included in the platform', ar: 'برمجيات · ضمن المنصة' });
    if (p.optional) return L({ en: 'Optional module · priced after the site survey', ar: 'وحدة اختيارية · تُسعّر بعد مسح الموقع' });
    if (p.priceText) return L(p.priceText);
    const per = p.per ? L(p.per) : L({ en: 'per unit', ar: 'للوحدة' });
    const r = p.price.lo === p.price.hi ? fmt(p.price.lo) : `${fmt(p.price.lo)}–${fmt(p.price.hi)}`;
    return `${r} ${per}`;
  }
  function renderExplorer() {
    const list = $('#ex-list'); if (!list) return;
    let html = '';
    for (const g of Object.keys(GROUPS)) {
      const items = PARTS.map((p, i) => [p, i]).filter(([p]) => p.group === g);
      html += `<div class="ex-group"><span>${L(GROUPS[g])}</span><span>${items.length} ${L({ en: 'parts', ar: 'أجزاء' })}</span></div>`;
      for (const [p, i] of items) {
        const tag = p.optional ? `<span class="tag soft">${L({ en: 'Optional', ar: 'اختياري' })}</span>` : p.software ? `<span class="tag water">${L({ en: 'Software', ar: 'برمجيات' })}</span>` : '';
        html += `<button class="ex-item${picked === p.id ? ' on' : ''}${installed(p) ? '' : ' off'}" data-id="${p.id}"><i>${i + 1}</i><span>${L(p.name)}</span>${tag}</button>`;
      }
    }
    list.innerHTML = html;
    $$('.ex-item', list).forEach(b => b.addEventListener('click', () => pick(b.dataset.id)));
    const d = $('#ex-detail'), p = PARTS.find(x => x.id === picked);
    const sec = (t, body) => `<div class="dsec"><small>${L(t)}</small>${body}</div>`;
    d.innerHTML = p
      ? `<button class="back" id="ex-back">${L({ en: '← All parts', ar: 'كل الأجزاء ←' })}</button><span class="tag soft">${L(GROUPS[p.group])}</span><h3>${PARTS.indexOf(p) + 1}. ${L(p.name)}</h3>`
        + (installed(p) ? '' : `<div class="notin">${L({ en: 'Not installed with this measurement option', ar: 'غير مركّب مع خيار القياس هذا' })}</div>`)
        + sec({ en: 'What it does', ar: 'وظيفته' }, `<p>${L(p.desc)}</p>`)
        + sec({ en: 'Where it goes', ar: 'مكانه' }, `<p>${L(p.where)}</p>`)
        + sec({ en: 'Connects to', ar: 'يتصل بـ' }, `<ul>${p.connects.map(c => `<li>${L(c)}</li>`).join('')}</ul>`)
        + sec({ en: 'Key specifications', ar: 'المواصفات الرئيسية' }, `<div class="spec">${p.spec.map(s => `<span class="tag water">${s}</span>`).join('')}</div>`)
        + sec({ en: 'Indicative price (SAR, excl. VAT)', ar: 'السعر التقديري (ريال، دون الضريبة)' }, `<div class="price">${priceLine(p)}</div>`)
      : `<p>${L({ en: 'The filling station, a tanker and a client site, with the platform above them. Pick a part from the list or click a pin.', ar: 'محطة التعبئة والصهريج وموقع العميل، والمنصة فوقها. اختر جزءًا من القائمة أو اضغط على رقم.' })}</p>`;
    const back = $('#ex-back'); if (back) back.addEventListener('click', () => { picked = null; $$('.pin').forEach(b => b.classList.remove('on')); renderExplorer(); });
    $$('#ex-strat button[data-s]').forEach(b => b.classList.toggle('on', b.dataset.s === strategy));
    renderRunUI();
  }
  function pick(id) { picked = id; renderExplorer(); if (ex) ex.focus(id); }
  function showAlert(key) {
    lastAlert = key; const box = $('#ex-alert');
    if (!key) { box.className = 'ex-alert'; return; }
    box.className = 'ex-alert show'; box.innerHTML = `<b>⚠ ${L(ALERTS[key])}</b>${L({ en: 'Sent to operations by SMS, WhatsApp and push.', ar: 'أُرسل إلى العمليات عبر الرسائل وواتساب والإشعارات.' })}`;
  }
  // Scenario buttons, step list and the live meter panel
  function renderRunUI() {
    $$('[data-play]').forEach(b => { const s = b.dataset.play; b.classList.toggle('on', running === s); b.textContent = running === s ? `■ ${L({ en: 'Stop', ar: 'إيقاف' })}` : `▶ ${L(SCENARIOS[s].name)}`; });
    const fb = $('#flow-toggle'); if (fb) { fb.classList.toggle('on', !!(ex && ex.flow)); fb.textContent = L({ en: 'Show data flow', ar: 'إظهار تدفق البيانات' }); }
    const hud = $('#ex-hud'); if (!hud) return;
    if (!running) { hud.classList.remove('show'); return; }
    const sc = SCENARIOS[running];
    hud.classList.add('show');
    hud.innerHTML = `<div class="hd"><span class="live"></span><b>${L(sc.name)}</b></div><ol>${sc.steps.map((s, i) => `<li class="${i < runStep ? 'done' : i === runStep ? 'now' : ''}">${L(s)}</li>`).join('')}</ol>
      <div class="meters"><div><span>${L({ en: 'Station meter', ar: 'عداد المحطة' })}</span><b class="num" id="hv-st"></b></div><div><span>${L({ en: 'Tanker meter', ar: 'عداد الصهريج' })}</span><b class="num" id="hv-tk"></b></div><div><span>${L({ en: 'Speed', ar: 'السرعة' })}</span><b class="num" id="hv-sp"></b></div><div><span>${L({ en: 'Variance', ar: 'الفرق' })}</span><b class="num" id="hv-va"></b></div></div>`;
    paintHud();
  }
  function paintHud() {
    const s = $('#hv-st'); if (!s) return;
    const v = hudVals, lt = lang === 'ar' ? ' لتر' : ' L', kmh = lang === 'ar' ? ' كم/س' : ' km/h';
    s.textContent = fmt(v.station) + lt; $('#hv-tk').textContent = fmt(v.tanker) + lt; $('#hv-sp').textContent = v.speed + kmh;
    $('#hv-va').textContent = v.station && v.tanker ? (Math.abs(v.station - v.tanker) / v.station * 100).toFixed(2) + '%' : '—';
  }
  function startExplorer() {
    if (ex || !window.THREE) return;
    ex = MScene.explorer($('#ex-canvas'), $('#ex-pins'), PARTS, {
      pick, alert: showAlert,
      run: (name, i) => { running = name; runStep = i || 0; renderRunUI(); },
      hud: v => { hudVals = v; paintHud(); },
    });
    $$('#ex-filter button').forEach(b => b.addEventListener('click', () => { $$('#ex-filter button').forEach(x => x.classList.toggle('on', x === b)); exGroup = b.dataset.g; ex.filter(exGroup); }));
    $$('#ex-strat button[data-s]').forEach(b => b.addEventListener('click', () => { strategy = b.dataset.s; ex.setInstalled(strategy === 'all' ? null : PARTS.filter(installed).map(p => p.id)); renderExplorer(); }));
    $$('[data-play]').forEach(b => b.addEventListener('click', () => ex.play(b.dataset.play)));
    $('#flow-toggle').addEventListener('click', () => { ex.setFlow(!ex.flow); renderRunUI(); });
    $('#ex-reset').addEventListener('click', () => { picked = null; $$('#ex-filter button').forEach(x => x.classList.toggle('on', x.dataset.g === 'all')); ex.filter('all'); ex.reset(); renderExplorer(); });
    $$('[data-watch]').forEach(b => b.addEventListener('click', () => { $('#explore').scrollIntoView({ behavior: 'smooth' }); setTimeout(() => ex.play(b.dataset.watch), 800); }));
    renderRunUI();
  }

  /* ================= Data flow ================= */
  const FLOW = {
    nodes: [
      { id: 'd1', x: 20, y: 30, w: 250, t: { en: 'Station meters and valve', ar: 'عدادات المحطة والصمام' }, s: 'Modbus · pulse' },
      { id: 'd2', x: 20, y: 150, w: 250, t: { en: 'ANPR, RFID, CV cameras', ar: 'الكاميرات وقارئ RFID' }, s: 'Ethernet · ONVIF' },
      { id: 'd3', x: 20, y: 270, w: 250, t: { en: 'Tanker sensors and meter', ar: 'حساسات الصهريج وعداده' }, s: 'RS-485 · CAN' },
      { id: 'd4', x: 20, y: 390, w: 250, t: { en: 'Client tank sensor', ar: 'حساس خزان العميل' }, s: 'NB-IoT' },
      { id: 'e1', x: 340, y: 90, w: 240, t: { en: 'Station PLC + gateway', ar: 'وحدة التحكم والبوابة' }, s: 'local cache · buffers' },
      { id: 'e2', x: 340, y: 270, w: 240, t: { en: 'Tanker gateway', ar: 'بوابة الصهريج' }, s: 'store-and-forward' },
      { id: 'e3', x: 340, y: 390, w: 240, t: { en: 'NB-IoT network', ar: 'شبكة NB-IoT' }, s: 'operator network' },
      { id: 'core', x: 650, y: 170, w: 260, h: 170, core: true, t: { en: 'Mijdaf platform · KSA', ar: 'منصة مجداف · المملكة' }, s: 'MQTT · rules · reconciliation', s2: 'agentic ops · audit database' },
      { id: 'o1', x: 980, y: 20, w: 240, t: { en: 'Operations dashboard', ar: 'لوحة العمليات' }, s: 'web · AR / EN' },
      { id: 'o2', x: 980, y: 120, w: 240, t: { en: 'Client, driver, manager apps', ar: 'تطبيقات العميل والسائق والمدير' }, s: 'iOS · Android · web' },
      { id: 'o3', x: 980, y: 220, w: 240, t: { en: 'Alerts', ar: 'التنبيهات' }, s: 'SMS · WhatsApp · email · push' },
      { id: 'o4', x: 980, y: 320, w: 240, t: { en: 'Reports', ar: 'التقارير' }, s: 'PDF · Excel · CSV' },
      { id: 'o5', x: 980, y: 420, w: 240, t: { en: 'Open APIs', ar: 'واجهات برمجية مفتوحة' }, s: 'ERP · WASL · SWA feed' },
    ],
    links: [['d1', 'e1'], ['d2', 'e1'], ['d3', 'e2'], ['d4', 'e3'], ['e1', 'core', 1], ['e2', 'core', 1], ['e3', 'core', 1], ['core', 'o1'], ['core', 'o2'], ['core', 'o3'], ['core', 'o4'], ['core', 'o5']],
  };
  let flowCut = false, buffered = 0, flowDots = [];
  function renderFlow() {
    const svg = $('#flow-svg'); if (!svg) return;
    const N = Object.fromEntries(FLOW.nodes.map(n => [n.id, Object.assign({ h: 72 }, n)]));
    const rtl = lang === 'ar', X = n => rtl ? 1240 - n.x - n.w : n.x;
    let s = '';
    FLOW.links.forEach(([a, b, net], i) => {
      const A = N[a], B = N[b];
      const ax = rtl ? X(A) : X(A) + A.w, bx = rtl ? X(B) + B.w : X(B), ay = A.y + A.h / 2, by = B.y + B.h / 2, mx = (ax + bx) / 2;
      s += `<path id="fl${i}" class="link${net ? ' net' : ''}" d="M${ax} ${ay} C ${mx} ${ay}, ${mx} ${by}, ${bx} ${by}"/>`;
    });
    for (const n of Object.values(N)) {
      const x = X(n), tx = rtl ? x + n.w - 18 : x + 18, anchor = rtl ? 'end' : 'start';
      s += `<g class="node${n.core ? ' core' : ''}"><rect x="${x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="14"/>`
        + `<text x="${tx}" y="${n.y + (n.core ? 60 : 32)}" text-anchor="${anchor}">${L(n.t)}</text>`
        + `<text class="s" x="${tx}" y="${n.y + (n.core ? 92 : 54)}" text-anchor="${anchor}">${n.s}</text>`
        + (n.s2 ? `<text class="s" x="${tx}" y="${n.y + 116}" text-anchor="${anchor}">${n.s2}</text>` : '') + `</g>`;
    }
    s += `<g id="flow-dots"></g>`;
    svg.innerHTML = s;
    flowDots = FLOW.links.map((l, i) => ({ path: $('#fl' + i, svg), net: !!l[2], out: l[0] === 'core', t: Math.random() }));
    const g = $('#flow-dots', svg);
    flowDots.forEach(d => { d.el = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); d.el.setAttribute('r', 5.5); d.el.setAttribute('class', 'dot' + (d.out ? ' o' : '')); g.appendChild(d.el); d.len = d.path.getTotalLength(); });
    setFlowStatus();
  }
  function setFlowStatus() {
    $('#flow').classList.toggle('cut', flowCut);
    $('#cut-btn').textContent = flowCut ? L({ en: 'Restore the 4G signal', ar: 'أعد شبكة 4G' }) : L({ en: 'Cut the 4G signal', ar: 'اقطع شبكة 4G' });
    $('#flow-status').textContent = flowCut
      ? L({ en: 'Offline · station keeps filling from its local cache; readings held on devices', ar: 'دون اتصال · المحطة تواصل التعبئة من ذاكرتها، والقراءات محفوظة في الأجهزة' })
      : L({ en: 'Connected · readings arrive every 10–60 s', ar: 'متصل · تصل القراءات كل 10 إلى 60 ثانية' });
  }
  function flowLoop() {
    let last = performance.now();
    (function tick(now) {
      requestAnimationFrame(tick); const dt = Math.min(.05, (now - last) / 1000); last = now;
      for (const d of flowDots) {
        if (!d.len) continue;
        const stalled = flowCut && (d.net || d.out);
        if (!stalled) d.t = (d.t + dt * (buffered > 0 && d.net ? 1.6 : .45)) % 1;
        const p = d.path.getPointAtLength(d.t * d.len); d.el.setAttribute('cx', p.x); d.el.setAttribute('cy', p.y);
        d.el.style.opacity = stalled ? .15 : 1;
      }
      if (flowCut) buffered += dt * 6; else if (buffered > 0) buffered = Math.max(0, buffered - dt * 40);
      const b = $('#buffer'); if (b) b.textContent = fmt(Math.round(buffered));
    })(last);
    // Runs the outage demo on its own: connected 9 s, offline 6 s, repeat, until the viewer clicks
    let flowAuto = true; const seen = onScreen($('#flow'));
    setInterval(() => { if (!flowAuto || !seen()) return; flowCut = !flowCut; setFlowStatus(); }, 7500);
    $('#cut-btn').addEventListener('click', () => { flowAuto = false; flowCut = !flowCut; setFlowStatus(); });
  }
  function onScreen(el, ratio = .3) { let v = false; new IntersectionObserver(e => { v = e[0].intersectionRatio >= ratio; }, { threshold: [0, ratio, .7] }).observe(el); return () => v; }

  /* ================= Self-running sections ================= */
  function liveSections() {
    // Dashboard cycles through its views until someone clicks a module
    const dashSeen = onScreen($('.app'), .25), cycle = ['overview', 'recon', 'alerts', 'filling', 'telemetry'];
    setInterval(() => { if (dashAuto && dashSeen()) { mod = cycle[(cycle.indexOf(mod) + 1) % cycle.length]; renderDash(); } }, 6500);
    // Phones: arrival countdown, filling counter and a recurring alert
    const phSeen = onScreen($('#phones') || $('.phones'), .2), t0 = performance.now();
    (function ph() {
      requestAnimationFrame(ph); if (!phSeen()) return;
      const k = ((performance.now() - t0) / 22000) % 1;
      const eta = $('#ph-eta'), prog = $('#ph-prog'), fill = $('#ph-fill'), bar = $('#ph-fillbar'), push = $('#ph-push');
      if (eta) eta.textContent = k > .92 ? L({ en: 'Arrived', ar: 'وصل' }) : `${Math.max(1, Math.round(19 * (1 - k)))} ${L({ en: 'min', ar: 'د' })}`;
      if (prog) prog.style.width = (30 + 70 * k) + '%';
      const f = Math.min(1, k * 1.25); if (fill) fill.textContent = `${fmt(Math.round(15000 * f))} / 15,000 L`; if (bar) bar.style.width = (f * 100) + '%';
      if (push) push.classList.toggle('away', k < .15);
    })();
    // The three-meter chain refills every few seconds while on screen
    const chain = $('#chain'), chSeen = onScreen(chain, .4);
    setInterval(() => {
      if (!chSeen()) return; chain.classList.remove('in'); void chain.offsetWidth;
      setTimeout(() => { chain.classList.add('in'); countUp(chain); }, 250);
    }, 9000);
  }
  function countUp(root) {
    $$('[data-count]', root).forEach(c => { const to = +c.dataset.count, s = performance.now(); (function step(n) { const k = Math.min(1, (n - s) / 1600); c.textContent = fmt(Math.round(to * (1 - Math.pow(1 - k, 3)))); if (k < 1) requestAnimationFrame(step); })(s); });
  }

  /* ================= Dashboard ================= */
  const MODULES = [
    { id: 'overview', n: 1, t: { en: 'Live overview', ar: 'نظرة مباشرة' } },
    { id: 'orders', n: 2, t: { en: 'Client app and orders', ar: 'تطبيق العميل والطلبات' }, d: { en: 'Arabic and English ordering, live tracking, tank-ready confirmation, digital receipts and ratings.', ar: 'طلب بالعربية والإنجليزية، وتتبع مباشر، وتأكيد جاهزية الخزان، وإيصالات رقمية وتقييم.' } },
    { id: 'driver', n: 3, t: { en: 'Driver app', ar: 'تطبيق السائق' }, d: { en: 'Assigned loads, driver identity, step-by-step instructions, geofenced delivery and an offline event queue.', ar: 'الحمولات المسندة، وهوية السائق، وتعليمات خطوة بخطوة، وتسليم ضمن النطاق، وقائمة أحداث تعمل دون اتصال.' } },
    { id: 'filling', n: 4, t: { en: 'Filling and batch orders', ar: 'التعبئة وأوامر الدفعات' }, d: { en: 'ANPR, RFID and onboard identity checks, authorised quotas, valve interlocks and batch-fill records.', ar: 'التحقق بالكاميرا والبطاقة والهوية، والحصص المصرح بها، وأقفال الصمامات، وسجلات التعبئة.' } },
    { id: 'telemetry', n: 5, t: { en: 'Tanker telemetry', ar: 'بيانات الصهاريج' }, d: { en: 'GPS, level, purity, hatch and valve status, and discharge events for every tanker.', ar: 'الموقع والمستوى والنقاء وحالة الفتحة والصمام وأحداث التفريغ لكل صهريج.' } },
    { id: 'recon', n: 6, t: { en: 'Reconciliation', ar: 'المطابقة' } },
    { id: 'alerts', n: 7, t: { en: 'Alerts and actions', ar: 'التنبيهات والإجراءات' } },
    { id: 'reports', n: 8, t: { en: 'Reports, ERP and audit', ar: 'التقارير والربط والتدقيق' }, d: { en: 'Daily and monthly reports, electronic delivery notes, exports, one ERP connection and a full audit trail.', ar: 'تقارير يومية وشهرية، وإشعارات تسليم إلكترونية، وتصدير، وربط مع نظام ERP، وسجل تدقيق كامل.' } },
  ];
  let dashAuto = true;
  let mod = 'overview', live ={ flow: 182.4, today: 642.7, agree: 99.6 };
  const FLEET = [
    ['TNK-03', '108', 'r', { en: 'En route', ar: 'في الطريق' }, '15,000'], ['TNK-05', '121', 'f', { en: 'Filling', ar: 'تعبئة' }, '9,420'],
    ['TNK-07', '114', 'd', { en: 'Delivering', ar: 'تسليم' }, '15,000'], ['TNK-09', '131', 'h', { en: 'Held · hatch', ar: 'معلّق · فتحة' }, '14,210'], ['TNK-12', '117', 'i', { en: 'Idle', ar: 'متوقف' }, '0'],
  ];
  function renderDash() {
    const nav = $('#app-nav'), main = $('#app-main'); if (!nav) return;
    nav.innerHTML = MODULES.map(m => `<button class="${m.id === mod ? 'on' : ''}" data-m="${m.id}"><i>${m.n}</i>${L(m.t)}</button>`).join('')
      + `<div class="later">${L({ en: 'Added at rollout: dispatch and scheduling, agentic operations, computer vision, more ERP and government links.', ar: 'تُضاف عند التوسع: الجدولة والإرسال، والعمليات الذكية، والرؤية الحاسوبية، وربط إضافي مع الأنظمة الحكومية.' })}</div>`;
    $$('button', nav).forEach(b => b.addEventListener('click', () => { dashAuto = false; mod = b.dataset.m; renderDash(); }));
    const m = MODULES.find(x => x.id === mod); $('#app-crumb').textContent = L(m.t);
    const upd = L({ en: 'updates every 10 s', ar: 'تحديث كل 10 ثوانٍ' });
    if (mod === 'overview') {
      main.innerHTML = `<h3>${L(m.t)}<small>${upd}</small></h3>
      <div class="tiles">
        <div class="tile"><span>${L({ en: 'Fill rate now', ar: 'معدل التعبئة الآن' })}</span><b id="t-flow">${live.flow.toFixed(1)}</b><small>m³/h</small></div>
        <div class="tile"><span>${L({ en: 'Delivered today', ar: 'المسلّم اليوم' })}</span><b id="t-today">${live.today.toFixed(1)}</b><small>m³ · +6.1%</small></div>
        <div class="tile"><span>${L({ en: 'Active tankers', ar: 'صهاريج نشطة' })}</span><b>4 / 5</b><small>${L({ en: '1 idle', ar: '1 متوقف' })}</small></div>
        <div class="tile"><span>${L({ en: 'Meter agreement', ar: 'تطابق العدادات' })}</span><b id="t-agree">${live.agree.toFixed(1)}%</b><small>${L({ en: 'within tolerance', ar: 'ضمن الحد' })}</small></div>
        <div class="tile alarm"><span>${L({ en: 'Open alerts', ar: 'تنبيهات مفتوحة' })}</span><b>1</b><small>${L({ en: 'hatch · TNK-09', ar: 'فتحة · TNK-09' })}</small></div>
      </div>
      <div class="panes">
        <div class="pane map"><h4>${L({ en: 'Fleet map', ar: 'خريطة الأسطول' })}</h4>
          <svg viewBox="0 0 520 260"><rect width="520" height="260" rx="10" fill="#0A1A3A"/>
          <path d="M40 210 C 140 200, 170 90, 280 100 S 430 60, 480 50" stroke="#2A4A86" stroke-width="8" fill="none" stroke-linecap="round"/>
          <path d="M280 100 C 300 160, 360 200, 470 215" stroke="#2A4A86" stroke-width="6" fill="none" stroke-linecap="round"/>
          <circle cx="480" cy="50" r="26" fill="none" stroke="#37D38D" stroke-dasharray="4 4"/><circle cx="470" cy="215" r="26" fill="none" stroke="#37D38D" stroke-dasharray="4 4"/>
          <rect x="22" y="192" width="36" height="36" rx="8" fill="#EE6A22"/>
          <text x="66" y="236" fill="#A2B3D2" font-size="13" font-family="IBM Plex Mono">${L({ en: 'Station A', ar: 'المحطة أ' })}</text>
          <text x="420" y="24" fill="#A2B3D2" font-size="13" font-family="IBM Plex Mono">${L({ en: 'Site 2', ar: 'الموقع 2' })}</text>
          <text x="400" y="252" fill="#A2B3D2" font-size="13" font-family="IBM Plex Mono">${L({ en: 'Site 1', ar: 'الموقع 1' })}</text>
          <circle id="m1" r="8" fill="#3FB6F0" stroke="#fff" stroke-width="2.5"/><circle id="m2" r="8" fill="#3FB6F0" stroke="#fff" stroke-width="2.5"/>
          <circle cx="330" cy="172" r="9" fill="#FF5A4D" stroke="#fff" stroke-width="2.5"><animate attributeName="r" values="9;13;9" dur="1.2s" repeatCount="indefinite"/></circle>
          </svg></div>
        <div class="pane"><h4>${L({ en: 'Fleet now', ar: 'الأسطول الآن' })}</h4><table class="mini"><tr><th>${L({ en: 'Tanker', ar: 'الصهريج' })}</th><th>${L({ en: 'Driver', ar: 'السائق' })}</th><th>${L({ en: 'Status', ar: 'الحالة' })}</th><th>L</th></tr>
          ${FLEET.map(f => `<tr><td>${f[0]}</td><td>${f[1]}</td><td><span class="st ${f[2]}">${L(f[3])}</span></td><td>${f[4]}</td></tr>`).join('')}</table></div>
      </div>`;
    } else if (mod === 'recon') {
      const rows = [['T-2041', 'TNK-07', 15000, 15000, 14994, 'ok'], ['T-2040', 'TNK-03', 15000, 14990, 14987, 'ok'], ['T-2039', 'TNK-09', 15000, 14210, 0, 'held'], ['T-2038', 'TNK-05', 12000, 11995, 11990, 'ok'], ['T-2037', 'TNK-12', 15000, 15000, 14102, 'gap']];
      main.innerHTML = `<h3>${L(m.t)}<small>${L({ en: 'three meters per trip', ar: 'ثلاثة عدادات لكل رحلة' })}</small></h3>
      <div class="pane"><table class="mini"><tr><th>${L({ en: 'Trip', ar: 'الرحلة' })}</th><th>${L({ en: 'Tanker', ar: 'الصهريج' })}</th><th>${L({ en: 'Station', ar: 'المحطة' })}</th><th>${L({ en: 'Tank', ar: 'الخزان' })}</th><th>${L({ en: 'Outlet', ar: 'المخرج' })}</th><th>${L({ en: 'Result', ar: 'النتيجة' })}</th></tr>
      ${rows.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td><td>${fmt(r[2])}</td><td>${fmt(r[3])}</td><td>${r[4] ? fmt(r[4]) : '—'}</td><td><span class="st ${r[5] === 'ok' ? 'd' : r[5] === 'held' ? 'r' : 'h'}">${L(r[5] === 'ok' ? { en: 'Agreed · receipt sent', ar: 'متطابقة · أُرسل الإيصال' } : r[5] === 'held' ? { en: 'Held · hatch event', ar: 'معلّقة · حدث فتحة' } : { en: 'Gap 6% · investigate', ar: 'فرق 6% · للتحقيق' })}</span></td></tr>`).join('')}</table></div>
      <p class="muted" style="color:var(--muted);margin-top:14px;font-size:14px">${L({ en: 'A gap is flagged with truck, driver, time and place, so it can be investigated the same day.', ar: 'يُعلَّم أي فرق مع الصهريج والسائق والوقت والمكان، ليُحقق فيه في اليوم نفسه.' })}</p>`;
    } else if (mod === 'alerts') {
      const al = [['h', '05:58', { en: 'Hatch opened on the road · TNK-09', ar: 'فتح الفتحة في الطريق · TNK-09' }, { en: 'Load held · awaiting supervisor', ar: 'الحمولة معلّقة · بانتظار المشرف' }], ['r', '05:31', { en: 'Low flow at Bay 2', ar: 'تدفق منخفض في المسار 2' }, { en: 'Resolved by agent · queue re-planned', ar: 'حُل تلقائيًا · أُعيد ترتيب الطابور' }], ['r', '04:47', { en: 'Gateway offline 6 min · TNK-12', ar: 'البوابة دون اتصال 6 دقائق · TNK-12' }, { en: 'Synced · no data lost', ar: 'تمت المزامنة · لا فقد للبيانات' }], ['d', '04:10', { en: 'Plate and tag mismatch at gate', ar: 'عدم تطابق اللوحة والبطاقة' }, { en: 'Barrier stayed down · security told', ar: 'بقي الحاجز مغلقًا · أُبلغ الأمن' }]];
      main.innerHTML = `<h3>${L(m.t)}<small>${L({ en: 'agents resolve the routine', ar: 'الوكلاء يعالجون الروتيني' })}</small></h3>
      <div class="pane"><table class="mini"><tr><th>${L({ en: 'Time', ar: 'الوقت' })}</th><th>${L({ en: 'Event', ar: 'الحدث' })}</th><th>${L({ en: 'What happened', ar: 'ما حدث' })}</th></tr>
      ${al.map(a => `<tr><td>${a[1]}</td><td><span class="st ${a[0]}">${L(a[2])}</span></td><td>${L(a[3])}</td></tr>`).join('')}</table></div>`;
    } else {
      main.innerHTML = `<h3>${L(m.t)}</h3><div class="mod"><span class="tag">${L({ en: 'Module', ar: 'وحدة' })} ${m.n}</span><p>${L(m.d)}</p></div>`;
    }
  }
  function dashLoop() {
    let a = 0;
    setInterval(() => {
      live.flow = 170 + Math.random() * 25; live.today += Math.random() * .6; live.agree = 99.3 + Math.random() * .5;
      const f = $('#t-flow'), t = $('#t-today'), g = $('#t-agree');
      if (f) f.textContent = live.flow.toFixed(1); if (t) t.textContent = live.today.toFixed(1); if (g) g.textContent = live.agree.toFixed(1) + '%';
      const d = new Date(); $('#clock').textContent = d.toTimeString().slice(0, 5);
    }, 2000);
    (function mv() {
      requestAnimationFrame(mv); a += .002;
      const m1 = $('#m1'), m2 = $('#m2'); if (!m1) return;
      const p = (k, x0, y0, x1, y1, x2, y2, x3, y3) => { const u = 1 - k; return [u * u * u * x0 + 3 * u * u * k * x1 + 3 * u * k * k * x2 + k * k * k * x3, u * u * u * y0 + 3 * u * u * k * y1 + 3 * u * k * k * y2 + k * k * k * y3]; };
      const [x1, y1] = p(a % 1, 40, 210, 140, 200, 170, 90, 280, 100); m1.setAttribute('cx', x1); m1.setAttribute('cy', y1);
      const [x2, y2] = p((a * .7 + .5) % 1, 280, 100, 300, 160, 360, 200, 470, 215); m2.setAttribute('cx', x2); m2.setAttribute('cy', y2);
    })();
  }

  /* ================= Cost lines ================= */
  const LINES = [
    [{ en: 'Station hardware', ar: 'معدات المحطة' }, { en: 'Meters, valves, ANPR, RFID, PLC, panel, barriers, gateway', ar: 'العدادات والصمامات والكاميرات والقارئ ووحدة التحكم والخزانة والحواجز والبوابة' }, 40310, 62834],
    [{ en: 'Tanker kits × 5', ar: 'تجهيزات الصهاريج × 5' }, { en: 'GPS, radar level, TDS, DN80 meter, outlet lock, sensors, gateway, dashcam, driver ID', ar: 'التتبع والمستوى والنقاء والعداد وقفل المخرج والحساسات والبوابة والكاميرا وهوية السائق' }, 58070, 102400],
    [{ en: 'Client-site sensors × 2', ar: 'حساسات مواقع العملاء × 2' }, { en: 'NB-IoT tank-level sensor and mounting', ar: 'حساس مستوى NB-IoT مع التثبيت' }, 3700, 6600],
    [{ en: 'Hardware contingency, 10%', ar: 'احتياطي المعدات 10%' }, { en: 'For supplier and site variations', ar: 'لتغيرات الموردين والموقع' }, 10208, 17183],
    [{ en: 'Software, 8 modules', ar: 'البرمجيات، 8 وحدات' }, { en: 'Apps, dashboard, reconciliation, reports, one ERP link', ar: 'التطبيقات ولوحة التحكم والمطابقة والتقارير وربط ERP واحد' }, 2745, 2745],
    [{ en: 'Accounts and first month of services', ar: 'الحسابات والشهر الأول من الخدمات' }, { en: 'App stores, domain, hosting, SIMs, NB-IoT, SMS', ar: 'متاجر التطبيقات والنطاق والاستضافة والشرائح والرسائل' }, 1575, 1575],
  ];
  function renderCost() {
    const el = $('#lines'); if (!el) return;
    const max = 110000, sar = (a, b) => a === b ? fmt(a) : `${fmt(a)}–${fmt(b)}`;
    el.innerHTML = LINES.map(([t, s, lo, hi]) => `<div class="ln"><div><b>${L(t)}</b><small>${L(s)}</small></div><div class="amt num">${sar(lo, hi)}</div><div class="rng"><i style="inset-inline-start:${lo / max * 100}%;width:${Math.max(1.2, (hi - lo) / max * 100)}%"></i></div></div>`).join('')
      + `<div class="ln tot"><div><b>${L({ en: 'Pilot total, excluding VAT', ar: 'إجمالي التجربة دون الضريبة' })}</b><small>${L({ en: 'Lower-cost to recommended specification, SAR', ar: 'من المواصفات الاقتصادية إلى الموصى بها، بالريال' })}</small></div><div class="amt num">116,608–193,337</div></div>`;
  }

  /* ================= Contact ================= */
  function renderContact() {
    $('#contact-line').textContent = CONFIG.contactPhone || '';
    if (CONFIG.contactPhone) $('#cta-mail').href = `tel:${CONFIG.contactPhone.replace(/\s/g, '')}`;
  }

  function renderAll() { renderExplorer(); renderFlow(); renderDash(); renderCost(); renderContact(); updateChip(chipState, chipK); }

  /* ================= Hero chip, counters, reveals, nav ================= */
  // The hero tanker runs its trip on a loop; the chip shows what it is doing right now
  let chipState = 'fill', chipK = 0, chipText = '';
  const STATE = { fill: { en: 'Filling', ar: 'تعبئة' }, road: { en: 'En route', ar: 'في الطريق' }, drop: { en: 'Discharging', ar: 'تفريغ' }, idle: { en: 'Idle', ar: 'متوقف' } };
  function updateChip(s, k) {
    chipState = s; chipK = k; const el = $('#hero-chip'); if (!el) return;
    let t = `TNK-07 · ${L(STATE[s])}`;
    if (s === 'fill' || s === 'drop') t += ` · ${fmt(Math.round((k || 0) * 15000))} ${lang === 'ar' ? 'لتر' : 'L'}`;
    if (t !== chipText) { chipText = t; el.textContent = t; }
  }
  function reveals() {
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return; e.target.classList.add('in'); io.unobserve(e.target);
      countUp(e.target);
    }), { threshold: .15 });
    $$('.reveal').forEach(el => io.observe(el));
    const links = $$('#nav a'), map = Object.fromEntries(links.map(a => [a.getAttribute('href').slice(1), a]));
    const io2 = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting && map[e.target.id]) { links.forEach(a => a.classList.remove('on')); map[e.target.id].classList.add('on'); } }), { rootMargin: '-45% 0px -50% 0px' });
    $$('main > section').forEach(s => io2.observe(s));
    const exio = new IntersectionObserver(es => { if (es[0].isIntersecting) { startExplorer(); exio.disconnect(); } }, { rootMargin: '600px' });
    exio.observe($('#explore'));
  }

  /* ================= Present mode ================= */
  const SECS = () => $$('main > section');
  let pi = 0;
  // In present mode every section is exactly one screen: content that is too tall is scaled down to fit
  function fitSections() {
    const H = window.innerHeight, on = document.body.classList.contains('present');
    SECS().forEach(s => {
      s.style.zoom = ''; s.style.minHeight = '';
      if (!on) return;
      const need = s.scrollHeight;
      if (need > H + 1) { const z = H / need; s.style.zoom = z; s.style.minHeight = (H / z) + 'px'; }
    });
  }
  function present(on, startAt) {
    document.body.classList.toggle('present', on); document.documentElement.classList.toggle('presenting', on);
    if (on) {
      pi = startAt !== undefined ? startAt : Math.max(0, SECS().findIndex(s => s.getBoundingClientRect().bottom > 80));
      const enter = () => { fitSections(); go(0, true); };
      const fs = document.documentElement.requestFullscreen?.(); if (fs && fs.then) fs.then(() => setTimeout(enter, 120), enter); else enter();
    } else { fitSections(); if (document.fullscreenElement) document.exitFullscreen?.(); }
  }
  window.addEventListener('resize', () => { if (document.body.classList.contains('present')) { fitSections(); go(0, true); } });
  function go(d, instant) { const s = SECS(); pi = Math.min(s.length - 1, Math.max(0, pi + d)); s[pi].scrollIntoView({ behavior: instant ? 'auto' : 'smooth', block: 'start' }); $('#hud-pos').textContent = `${pi + 1} / ${s.length}`; }
  // Play: the whole site runs itself like a film, section by section, and loops
  let auto = false, autoTimer = null;
  const DWELL = { hero: 8000, idea: 11000, explore: 64000, prevent: 12000, data: 17000, platform: 20000, apps: 14000, next: 9000 };
  function schedule() {
    clearTimeout(autoTimer); if (!auto) return;
    const id = SECS()[pi].id;
    autoTimer = setTimeout(() => { if (pi >= SECS().length - 1) pi = -1; go(1); schedule(); }, DWELL[id] || 10000);
  }
  function setAuto(on) { auto = on; $('#hud-auto').textContent = on ? '❚❚' : '▶'; schedule(); }
  $('#play-btn').addEventListener('click', () => { present(true, 0); setAuto(true); });
  $('#hud-auto').addEventListener('click', () => setAuto(!auto));
  $('#present-btn').addEventListener('click', () => { present(true); setAuto(false); });
  $('#hud-exit').addEventListener('click', () => { setAuto(false); present(false); });
  $('#hud-next').addEventListener('click', () => { go(1); schedule(); }); $('#hud-prev').addEventListener('click', () => { go(-1); schedule(); });
  document.addEventListener('keydown', e => {
    if (!document.body.classList.contains('present')) { if (e.key === 'p' && !e.target.closest('input')) present(true); return; }
    if (e.key === 'Escape') setAuto(false);
    const fwd = lang === 'ar' ? 'ArrowLeft' : 'ArrowRight', back = lang === 'ar' ? 'ArrowRight' : 'ArrowLeft';
    if ([fwd, 'PageDown', ' ', 'ArrowDown'].includes(e.key)) { e.preventDefault(); go(1); }
    if ([back, 'PageUp', 'ArrowUp'].includes(e.key)) { e.preventDefault(); go(-1); }
    if (e.key === 'Escape') present(false);
  });
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && document.body.classList.contains('present')) { setAuto(false); present(false); } });

  /* ================= Start ================= */
  let started = false;
  function start() {
    if (started) return; started = true;
    reveals(); flowLoop(); dashLoop(); liveSections();
    if (window.MScene) { try { MScene.hero($('#hero-canvas'), updateChip); } catch (e) { console.warn('3D unavailable', e); } }
  }
  let initial = 'en';
  try { initial = new URLSearchParams(location.search).get('lang') || localStorage.getItem('mj-lang') || 'en'; } catch (e) { }
  applyLang(initial === 'ar' ? 'ar' : 'en');
  let ok = false; try { ok = sessionStorage.getItem('mj-ok') === '1'; } catch (e) { }
  if (ok) unlock(); else setTimeout(() => $('#gate-pw').focus(), 50);
})();
