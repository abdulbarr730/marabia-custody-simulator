/* Mijdaf Al Arabia proposal page logic: gate, language, explorer, data flow, dashboard, present mode. */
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
  // Volumes are shown in cubic metres; the fleet runs 18 m³ and 12 m³ tankers
  const M3 = (v, d = 1) => `${v.toFixed(d)} ${lang === 'ar' ? 'م³' : 'm³'}`;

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
  // m: which measurement point a part belongs to (used by "Measure at"); parts without m are always installed
  const PARTS = [
    // Station
    { id: 'anpr', group: 'station', on: 'station', at: [-7.5, 4.5, -4.2], name: { en: 'ANPR camera', ar: 'كاميرا قراءة اللوحات' }, desc: { en: 'Reads the plate as the tanker reaches the gate. It must match the order before anything opens.', ar: 'تقرأ لوحة الصهريج عند وصوله إلى البوابة، ويجب أن تطابق الطلب قبل فتح أي شيء.' }, where: { en: 'On a pole at the entry gate, before the filling bay, about 4 m up, facing incoming tankers.', ar: 'على عمود عند بوابة الدخول قبل منطقة التعبئة، بارتفاع 4 أمتار تقريبًا، باتجاه الصهاريج القادمة.' }, connects: [{ en: 'Station PLC, Ethernet', ar: 'وحدة التحكم، إيثرنت' }, { en: 'Platform, via the gateway', ar: 'المنصة عبر البوابة' }], spec: ['Hikvision ANPR', 'IR night'] },
    { id: 'rfid', group: 'station', on: 'station', at: [-4.5, 5.9, 0], name: { en: 'UHF RFID reader', ar: 'قارئ RFID' }, desc: { en: 'Reads the tag on the windscreen: the second, independent identity check.', ar: 'يقرأ البطاقة على الزجاج الأمامي، وهي التحقق المستقل الثاني من الهوية.' }, where: { en: 'Under the canopy beam at the bay entrance.', ar: 'أسفل عارضة المظلة عند مدخل المسار.' }, connects: [{ en: 'Station PLC, RS-485', ar: 'وحدة التحكم، RS-485' }, { en: 'RFID windscreen tag, radio', ar: 'بطاقة الزجاج، لاسلكي' }], spec: ['UHF', 'RS-485'] },
    { id: 'barrier', group: 'station', on: 'station', at: [-6.6, 1.4, 3.4], name: { en: 'Boom barrier', ar: 'حاجز البوابة' }, desc: { en: 'Stays down until plate, tag and order agree; only then can the tanker drive in to fill.', ar: 'يبقى مغلقًا حتى تتطابق اللوحة والبطاقة والطلب، وعندها فقط يدخل الصهريج للتعبئة.' }, where: { en: 'At the entry gate, before the filling bay.', ar: 'عند بوابة الدخول، قبل منطقة التعبئة.' }, connects: [{ en: 'Station PLC', ar: 'وحدة التحكم' }], spec: ['Hikvision'] },
    { id: 'valve', group: 'station', on: 'station', m: 'station', at: [0, 5.6, -.6], name: { en: 'Motorised valve DN100', ar: 'صمام آلي DN100' }, desc: { en: 'Opens only for an authorised order and shuts at the exact quantity.', ar: 'يُفتح فقط لطلب مصرّح به، ويُغلق عند الكمية المطلوبة بالضبط.' }, where: { en: 'On the fill pipe, just after the meter.', ar: 'على أنبوب التعبئة بعد العداد مباشرة.' }, connects: [{ en: 'Station PLC, control signal', ar: 'وحدة التحكم، إشارة تحكم' }], spec: ['batch stop', 'fails closed'] },
    { id: 'panel', group: 'station', on: 'station', at: [3.2, 1.6, -4.6], name: { en: 'Control panel: PLC, HMI and UPS', ar: 'لوحة التحكم: PLC وشاشة ومزود طاقة احتياطي' }, desc: { en: 'Siemens S7-1200 runs the fill locally, even with no internet. Cooled stainless IP66 enclosure with DC UPS.', ar: 'وحدة Siemens S7-1200 تدير التعبئة محليًا حتى دون إنترنت، داخل خزانة مبرّدة IP66 مع طاقة احتياطية.' }, where: { en: 'Beside the bay, in a shaded spot near power.', ar: 'بجانب المسار، في مكان مظلل قريب من الكهرباء.' }, connects: [{ en: 'All station devices', ar: 'كل أجهزة المحطة' }, { en: '5G gateway', ar: 'بوابة 5G' }], spec: ['S7-1200', 'IP66', 'UPS'] },
    { id: 'gw5g', group: 'station', on: 'station', at: [3.2, 3.15, -4.6], name: { en: '5G industrial IoT gateway', ar: 'بوابة إنترنت الأشياء 5G' }, desc: { en: 'Sends station readings to the platform and holds them if the network drops.', ar: 'ترسل قراءات المحطة إلى المنصة وتحتفظ بها إذا انقطعت الشبكة.' }, where: { en: 'On top of the control panel.', ar: 'أعلى لوحة التحكم.' }, connects: [{ en: 'Station PLC, Ethernet', ar: 'وحدة التحكم، إيثرنت' }, { en: 'Platform, 5G / 4G', ar: 'المنصة، 5G / 4G' }], spec: ['dual SIM', 'buffers offline'] },
    { id: 'meter', group: 'station', on: 'station', m: 'station', at: [0, 5.6, -2.2], name: { en: 'DN100 electromagnetic flow meter', ar: 'عداد تدفق كهرومغناطيسي DN100' }, desc: { en: 'Counts every litre loaded, with no moving parts to wear or tamper with.', ar: 'يعدّ كل لتر يُعبأ، دون أجزاء متحركة تتآكل أو يُعبث بها.' }, where: { en: 'On the fill pipe above the bay, before the valve.', ar: 'على أنبوب التعبئة فوق المسار، قبل الصمام.' }, connects: [{ en: 'Station PLC, Modbus and pulse', ar: 'وحدة التحكم، Modbus ونبضات' }], spec: ['±0.5%', 'Modbus / pulse'] },
    { id: 'vsens', group: 'station', on: 'station', m: 'station', at: [.42, 5.85, -.6], name: { en: 'Valve position sensors', ar: 'حساسات وضع الصمام' }, desc: { en: 'Limit switches confirm the fill valve is fully open or fully shut. A valve that sticks, or is forced open, raises an alarm at once.', ar: 'مفاتيح حدّية تؤكد أن صمام التعبئة مفتوح أو مغلق بالكامل، وأي صمام يعلق أو يُفتح بالقوة يطلق إنذارًا فورًا.' }, where: { en: 'On the motorised fill valve.', ar: 'على صمام التعبئة الآلي.' }, connects: [{ en: 'Station PLC, digital input', ar: 'وحدة التحكم، مدخل رقمي' }], spec: ['open / shut', 'tamper alarm'] },
    { id: 'seat', group: 'station', on: 'station', m: 'station', at: [0, 4.1, 0], name: { en: 'Hatch and chute seat sensors', ar: 'حساسات تثبيت الفتحة والذراع' }, desc: { en: 'Optional. The valve refuses to open unless the filling arm is seated in the hatch.', ar: 'اختياري. لا يُفتح الصمام إلا إذا كانت ذراع التعبئة مثبتة في الفتحة.' }, where: { en: 'On the orange filling chute, where it seats in the tanker hatch.', ar: 'على أنبوب التعبئة البرتقالي حيث يستقر في فتحة الصهريج.' }, connects: [{ en: 'Station PLC, interlock', ar: 'وحدة التحكم، قفل أمان' }], spec: ['interlock', 'optional'], optional: true },
    { id: 'cv', group: 'station', on: 'station', at: [-4.5, 6, 3.9], name: { en: 'Computer-vision camera', ar: 'كاميرا الرؤية الحاسوبية' }, desc: { en: 'Watches the bay for spills, sprays, open outlets and people in the safety zone, and acts in seconds.', ar: 'تراقب المنصة لرصد الانسكاب والرش والمخارج المفتوحة ووجود أشخاص في منطقة الأمان، وتتصرف خلال ثوانٍ.' }, where: { en: 'On a canopy corner, looking down on the bay.', ar: 'على زاوية المظلة، مطلة على المسار.' }, connects: [{ en: 'Edge AI box, then the PLC', ar: 'جهاز الذكاء الطرفي ثم وحدة التحكم' }], spec: ['edge AI', 'optional'], optional: true },
    // Tanker
    { id: 'gps', group: 'tanker', on: 'tanker', at: [3.55, 4.2, 0], name: { en: 'GPS tracker', ar: 'جهاز تتبع GPS' }, desc: { en: 'Live position, route, speed and stops. CST-approved and WASL-ready.', ar: 'الموقع المباشر والمسار والسرعة والتوقفات. معتمد ومتوافق مع منصة وصل.' }, where: { en: 'Behind the dashboard, antenna on the cab roof.', ar: 'خلف لوحة القيادة، والهوائي على سقف المقصورة.' }, connects: [{ en: 'Tanker gateway', ar: 'بوابة الصهريج' }, { en: 'WASL, where required', ar: 'منصة وصل عند الحاجة' }], spec: ['Teltonika', 'WASL'] },
    { id: 'radar', group: 'tanker', on: 'tanker', m: 'tanker', at: [-2.6, 3.9, 0], name: { en: 'Radar tank-level sensor', ar: 'حساس رادار لمستوى الخزان' }, desc: { en: 'Measures what the tanker carries and spots any drop on the road.', ar: 'يقيس ما يحمله الصهريج ويرصد أي انخفاض في الطريق.' }, where: { en: 'On top of the tank, looking down.', ar: 'أعلى الخزان، موجّه إلى الأسفل.' }, connects: [{ en: 'Tanker gateway, RS-485', ar: 'بوابة الصهريج، RS-485' }], spec: ['non-contact'] },
    { id: 'outsens', group: 'tanker', on: 'tanker', at: [-4.3, 2.0, 0], name: { en: 'Outlet-valve sensor', ar: 'حساس صمام المخرج' }, desc: { en: 'Records every time the outlet opens, with the time and GPS position, so any opening away from a client site raises an alarm.', ar: 'يسجّل كل فتح للمخرج مع الوقت وموقع GPS، فيطلق أي فتح بعيدًا عن موقع العميل إنذارًا.' }, where: { en: 'On the outlet valve at the rear of the tank.', ar: 'على صمام المخرج في خلف الخزان.' }, connects: [{ en: 'Tanker gateway, digital input', ar: 'بوابة الصهريج، مدخل رقمي' }], spec: ['1 per tanker'] },
    { id: 'dn80', group: 'tanker', on: 'tanker', m: 'tanker', at: [-4.35, 1.5, .55], name: { en: 'DN80 battery outlet meter', ar: 'عداد مخرج DN80 بالبطارية' }, desc: { en: 'Counts every litre delivered, without mains power.', ar: 'يعدّ كل لتر يُسلَّم دون كهرباء خارجية.' }, where: { en: 'On the outlet pipe at the rear, in a sealed housing.', ar: 'على أنبوب المخرج في الخلف، داخل غلاف مختوم.' }, connects: [{ en: 'Tanker gateway, pulse or Modbus', ar: 'بوابة الصهريج، نبضات أو Modbus' }], spec: ['battery', 'sealed'] },
    { id: 'lock', group: 'tanker', on: 'tanker', m: 'tanker', at: [-4.35, 1.45, -.6], name: { en: 'Outlet lock valve', ar: 'صمام قفل المخرج' }, desc: { en: 'Optional. Physically keeps the outlet shut until the tanker is inside the client’s geofence and the client confirms.', ar: 'اختياري. يُبقي المخرج مغلقًا فعليًا حتى يدخل الصهريج نطاق العميل ويؤكد العميل.' }, where: { en: 'On the outlet, after the meter.', ar: 'على المخرج بعد العداد.' }, connects: [{ en: 'Tanker gateway, control signal', ar: 'بوابة الصهريج، إشارة تحكم' }], spec: ['geofenced', 'optional'], optional: true },
    { id: 'gw4g', group: 'tanker', on: 'tanker', at: [2.3, 1.4, 1.25], name: { en: '4G tanker gateway', ar: 'بوابة 4G للصهريج' }, desc: { en: 'Collects every sensor and buffers readings when coverage drops.', ar: 'تجمع قراءات كل الحساسات وتحفظها عند ضعف التغطية.' }, where: { en: 'In a sealed box on the chassis.', ar: 'في صندوق مختوم على الهيكل.' }, connects: [{ en: 'All tanker sensors', ar: 'كل حساسات الصهريج' }, { en: 'Platform, 4G', ar: 'المنصة، 4G' }], spec: ['store-and-forward'] },
    { id: 'driverid', group: 'tanker', on: 'tanker', at: [3.6, 2.2, -1.3], name: { en: 'Driver ID reader', ar: 'قارئ هوية السائق' }, desc: { en: 'Links every trip to the driver who made it.', ar: 'يربط كل رحلة بالسائق الذي نفذها.' }, where: { en: 'On the dashboard, by the driver.', ar: 'على لوحة القيادة بجانب السائق.' }, connects: [{ en: 'GPS tracker', ar: 'جهاز التتبع' }], spec: ['token'] },
    { id: 'tag', group: 'tanker', on: 'tanker', at: [4.9, 2.1, .85], name: { en: 'RFID windscreen tag', ar: 'بطاقة RFID على الزجاج' }, desc: { en: 'The tanker’s second identity, read at the gate.', ar: 'الهوية الثانية للصهريج، تُقرأ عند البوابة.' }, where: { en: 'Inside the windscreen, lower corner.', ar: 'داخل الزجاج الأمامي، في الزاوية السفلية.' }, connects: [{ en: 'Station RFID reader, radio', ar: 'قارئ المحطة، لاسلكي' }], spec: ['tamper-evident'] },
    // Site
    { id: 'geofence', group: 'site', on: 'site', at: [-8.8, .2, 0], name: { en: 'Delivery geofence', ar: 'النطاق الجغرافي للتسليم' }, desc: { en: 'A virtual fence around each client site. GPS proves the tanker was inside it when the outlet meter counted the delivery, so no sensor is needed on the client’s tank.', ar: 'سياج افتراضي حول كل موقع عميل. يثبت GPS أن الصهريج كان داخله عندما سجّل عداد المخرج التسليم، فلا حاجة إلى حساس على خزان العميل.' }, where: { en: 'Drawn on the map; nothing is installed.', ar: 'يُرسم على الخريطة دون تركيب أي جهاز.' }, connects: [{ en: 'GPS tracker, outlet meter and outlet sensor', ar: 'جهاز التتبع وعداد المخرج وحساس المخرج' }], spec: ['software'], software: true },
    { id: 'receipt', group: 'site', on: 'site', at: [3.5, 3.8, 4.2], name: { en: 'Client app and digital receipt', ar: 'تطبيق العميل والإيصال الرقمي' }, desc: { en: 'The client confirms the tank is ready, watches the litres and gets a receipt.', ar: 'يؤكد العميل جاهزية الخزان، ويتابع اللترات، ويستلم إيصالًا.' }, where: { en: 'On the client’s phone.', ar: 'على هاتف العميل.' }, connects: [{ en: 'Platform', ar: 'المنصة' }], spec: ['AR · EN'], software: true },
    // Platform
    { id: 'platform', group: 'platform', on: 'platform', at: [4, 8.6, -17], name: { en: 'Mijdaf Al Arabia platform, hosted in Saudi Arabia', ar: 'منصة مجداف العربية، مستضافة في المملكة' }, desc: { en: 'Reconciles every trip, raises alerts, and serves the dashboard, apps, reports and APIs.', ar: 'تطابق كل رحلة، وتطلق التنبيهات، وتخدم لوحة التحكم والتطبيقات والتقارير والواجهات البرمجية.' }, where: { en: 'Run from the control centre: a Saudi cloud region or your own server room.', ar: 'تُدار من مركز التحكم: منطقة سحابية سعودية أو غرفة خوادمك الخاصة.' }, connects: [{ en: 'Every gateway and app', ar: 'كل البوابات والتطبيقات' }, { en: 'ERP, WASL, SWA feeds', ar: 'ERP ووصل والهيئة' }], spec: ['KSA', 'MQTT', 'API'], software: true },
  ];
  const GROUPS = { station: { en: 'Filling station', ar: 'محطة التعبئة' }, tanker: { en: 'Tanker', ar: 'الصهريج' }, site: { en: 'Client site', ar: 'موقع العميل' }, platform: { en: 'Platform', ar: 'المنصة' } };
  const STRATEGIES = { station: { en: 'Filling station only', ar: 'محطة التعبئة فقط' }, tanker: { en: 'On each tanker', ar: 'على كل صهريج' }, all: { en: 'Station and tanker', ar: 'المحطة والصهريج' } };
  const SCENARIOS = {
    trip: { name: { en: 'A full trip', ar: 'رحلة كاملة' }, steps: [
      { en: 'The tanker stops at the station gate', ar: 'الصهريج يتوقف عند بوابة المحطة' },
      { en: 'Camera and tag confirm TNK-07; the barrier lifts', ar: 'الكاميرا والبطاقة تؤكدان TNK-07، ويرتفع الحاجز' },
      { en: 'Filling: the station meter counts every litre and stops at 18 m³', ar: 'التعبئة: عداد المحطة يحسب كل لتر ويتوقف عند 18 م³' },
      { en: 'On the road: position and tank level every few seconds', ar: 'في الطريق: الموقع ومستوى الخزان كل بضع ثوانٍ' },
      { en: 'Inside the client’s geofence; delivery is allowed', ar: 'داخل نطاق العميل، ويُسمح بالتسليم' },
      { en: 'Delivering: the outlet meter counts into the client’s tank', ar: 'التسليم: عداد المخرج يحسب داخل خزان العميل' },
      { en: 'Meters agree and GPS confirms the site; the receipt is sent', ar: 'تطابقت العدادات وأكّد GPS الموقع، وأُرسل الإيصال' }] },
    theft: { name: { en: 'Off-route discharge', ar: 'تفريغ خارج المسار' }, steps: [
      { en: 'TNK-07 leaves the station with a full load', ar: 'TNK-07 يغادر المحطة بحمولة كاملة' },
      { en: 'It stops away from every approved site', ar: 'يتوقف بعيدًا عن كل المواقع المعتمدة' },
      { en: 'The outlet sensor reports an opening outside the geofence', ar: 'حساس المخرج يُبلغ عن فتح خارج النطاق' },
      { en: 'Operations are alerted within seconds', ar: 'يُبلَّغ فريق العمليات خلال ثوانٍ' }] },
    leak: { name: { en: 'Night-time leak', ar: 'تسرب ليلي' }, steps: [
      { en: '02:14 · station closed, nobody in the bay', ar: '02:14 · المحطة مغلقة ولا أحد في المسار' },
      { en: 'The station meter still shows a flow', ar: 'عداد المحطة ما زال يسجل تدفقًا' },
      { en: 'Night-time flow alert: possible leak', ar: 'تنبيه تدفق ليلي: تسرب محتمل' }] },
  };
  const ALERTS = {
    theft: { en: 'Outlet opened outside the geofence · TNK-07', ar: 'فتح المخرج خارج النطاق · TNK-07' },
    leak: { en: 'Night-time flow at Station A', ar: 'تدفق ليلي في المحطة أ' },
  };

  /* ================= Explorer ================= */
  let ex = null, picked = null, exGroup = 'all', strategy = 'all', running = null, runStep = 0, lastAlert = null, hudVals = { station: 0, tanker: 0, speed: 0 };
  const installed = p => !p.m || strategy === 'all' || p.m === strategy;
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
    const v = hudVals, kmh = lang === 'ar' ? ' كم/س' : ' km/h';
    s.textContent = M3(v.station / 1000, 2); $('#hv-tk').textContent = M3(v.tanker / 1000, 2); $('#hv-sp').textContent = v.speed + kmh;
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
      { id: 'd1', x: 20, y: 60, w: 250, t: { en: 'Station meters and valve', ar: 'عدادات المحطة والصمام' }, s: 'Modbus · pulse' },
      { id: 'd2', x: 20, y: 220, w: 250, t: { en: 'ANPR, RFID, cameras', ar: 'الكاميرات وقارئ RFID' }, s: 'Ethernet · ONVIF' },
      { id: 'd3', x: 20, y: 380, w: 250, t: { en: 'Tanker GPS, level and meter', ar: 'GPS الصهريج ومستواه وعداده' }, s: 'RS-485 · pulse' },
      { id: 'e1', x: 340, y: 140, w: 240, t: { en: 'Station PLC + gateway', ar: 'وحدة التحكم والبوابة' }, s: 'local cache · buffers' },
      { id: 'e2', x: 340, y: 380, w: 240, t: { en: 'Tanker gateway', ar: 'بوابة الصهريج' }, s: 'store-and-forward' },
      { id: 'core', x: 650, y: 170, w: 260, h: 170, core: true, t: { en: 'Mijdaf Al Arabia platform · KSA', ar: 'منصة مجداف العربية · المملكة' }, s: 'MQTT · rules · reconciliation', s2: 'agentic ops · audit database' },
      { id: 'o1', x: 980, y: 20, w: 240, t: { en: 'Operations dashboard', ar: 'لوحة العمليات' }, s: 'web · AR / EN' },
      { id: 'o2', x: 980, y: 120, w: 240, t: { en: 'Client, driver, manager apps', ar: 'تطبيقات العميل والسائق والمدير' }, s: 'iOS · Android · web' },
      { id: 'o3', x: 980, y: 220, w: 240, t: { en: 'Alerts', ar: 'التنبيهات' }, s: 'SMS · WhatsApp · email · push' },
      { id: 'o4', x: 980, y: 320, w: 240, t: { en: 'Reports', ar: 'التقارير' }, s: 'PDF · Excel · CSV' },
      { id: 'o5', x: 980, y: 420, w: 240, t: { en: 'Open APIs', ar: 'واجهات برمجية مفتوحة' }, s: 'ERP · WASL · SWA feed' },
    ],
    links: [['d1', 'e1'], ['d2', 'e1'], ['d3', 'e2'], ['e1', 'core', 1], ['e2', 'core', 1], ['core', 'o1'], ['core', 'o2'], ['core', 'o3'], ['core', 'o4'], ['core', 'o5']],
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
    const dashSeen = onScreen($('.app'), .25), cycle = ['overview', 'orders', 'driver', 'filling', 'telemetry', 'recon', 'alerts', 'reports'];
    setInterval(() => { if (dashAuto && dashSeen()) { mod = cycle[(cycle.indexOf(mod) + 1) % cycle.length]; renderDash(); } }, 6500);
    // Phones: arrival countdown, filling counter and a recurring alert
    const phSeen = onScreen($('#phones') || $('.phones'), .2), t0 = performance.now();
    (function ph() {
      requestAnimationFrame(ph); if (!phSeen()) return;
      const k = ((performance.now() - t0) / 22000) % 1;
      const eta = $('#ph-eta'), prog = $('#ph-prog'), fill = $('#ph-fill'), bar = $('#ph-fillbar'), push = $('#ph-push');
      if (eta) eta.textContent = k > .92 ? L({ en: 'Arrived', ar: 'وصل' }) : `${Math.max(1, Math.round(19 * (1 - k)))} ${L({ en: 'min', ar: 'د' })}`;
      if (prog) prog.style.width = (30 + 70 * k) + '%';
      const f = Math.min(1, k * 1.25); if (fill) fill.textContent = `${(18 * f).toFixed(1)} / ${M3(18, 0)}`; if (bar) bar.style.width = (f * 100) + '%';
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

  /* ================= Film: one trip, from the client's order to the receipt ================= */
  const FILM = [
    { s: { en: 'Order', ar: 'الطلب' }, t: { en: 'The client orders', ar: 'العميل يطلب' }, d: { en: 'The client asks for 18 m³ of potable water in the app, picks a delivery window and confirms the site.', ar: 'يطلب العميل 18 م³ من المياه الصالحة للشرب عبر التطبيق، ويختار موعد التسليم ويؤكد الموقع.' }, m: [] },
    { s: { en: 'Dispatch', ar: 'الإسناد' }, t: { en: 'A tanker is assigned', ar: 'إسناد صهريج' }, d: { en: 'The platform gives the order to TNK-07 and driver 114. The job appears in the driver app.', ar: 'تُسند المنصة الطلب إلى TNK-07 والسائق 114، ويظهر في تطبيق السائق.' }, m: ['speed'] },
    { s: { en: 'Gate', ar: 'البوابة' }, t: { en: 'Checked at the gate', ar: 'التحقق عند البوابة' }, d: { en: 'At the entry gate, the camera reads the plate and the reader reads the tag. Only when both match the order does the barrier lift.', ar: 'عند بوابة الدخول تقرأ الكاميرا اللوحة ويقرأ القارئ البطاقة، ولا يرتفع الحاجز إلا إذا طابقا الطلب.' }, m: ['speed'] },
    { s: { en: 'Filling', ar: 'التعبئة' }, t: { en: 'Metered filling', ar: 'تعبئة مقاسة' }, d: { en: 'The orange chute lowers into the hatch. The station meter counts every litre and the valve shuts at exactly 18 m³.', ar: 'ينزل أنبوب التعبئة البرتقالي في الفتحة، ويعدّ عداد المحطة كل لتر، ويُغلق الصمام عند 18 م³ بالضبط.' }, m: ['station', 'level'] },
    { s: { en: 'Road', ar: 'الطريق' }, t: { en: 'Tracked on the road', ar: 'تتبع في الطريق' }, d: { en: 'GPS and the tank-level radar report every few seconds. A stop off route or a drop in level raises an alarm.', ar: 'يرسل GPS ورادار المستوى قراءاتهما كل بضع ثوانٍ، وأي توقف خارج المسار أو انخفاض في المستوى يطلق إنذارًا.' }, m: ['level', 'speed'] },
    { s: { en: 'Arrival', ar: 'الوصول' }, t: { en: 'Arrived at the client', ar: 'الوصول إلى العميل' }, d: { en: 'GPS shows the tanker inside the client’s geofence, and the client confirms the tank is ready.', ar: 'يُظهر GPS الصهريج داخل نطاق العميل، ويؤكد العميل جاهزية الخزان.' }, m: [] },
    { s: { en: 'Delivery', ar: 'التسليم' }, t: { en: 'Measured delivery', ar: 'تسليم مقاس' }, d: { en: 'The outlet meter counts the water into the client’s tank, and the outlet sensor logs when and where it opened.', ar: 'يعدّ عداد المخرج المياه داخل خزان العميل، ويسجّل حساس المخرج وقت ومكان الفتح.' }, m: ['outlet', 'level'] },
    { s: { en: 'Receipt', ar: 'الإيصال' }, t: { en: 'Receipt and reconciliation', ar: 'الإيصال والمطابقة' }, d: { en: 'At the control centre the station, tank and outlet readings agree, so the trip closes and the client gets a digital receipt.', ar: 'في مركز التحكم تتطابق قراءات المحطة والخزان والمخرج، فتُغلق الرحلة ويستلم العميل إيصالًا رقميًا.' }, m: ['station', 'outlet'] },
  ];
  let film = null, filmCh = 0, filmApp = '', filmSeen = false;
  const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const row = (k, v, cls = '') => `<div class="row"><span>${L(k)}</span><b class="${cls}">${v}</b></div>`;
  function filmAppHTML(i, r, p) {
    const T = x => `<div class="ttl">${L(x)}</div>`, bar = k => `<div class="pbar"><i style="width:${(k * 100).toFixed(1)}%"></i></div>`;
    const btn = (x, done) => `<div class="btn2${done ? ' done' : ''}">${L(x)}</div>`;
    const ok = x => `<span class="ok">✓ ${L(x)}</span>`;
    switch (i) {
      case 0: return T({ en: 'New order', ar: 'طلب جديد' }) + row({ en: 'Water', ar: 'المياه' }, M3(18, 0)) + row({ en: 'Site', ar: 'الموقع' }, L({ en: 'Al Malqa · Villa 14', ar: 'الملقا · فيلا 14' })) + row({ en: 'Window', ar: 'الموعد' }, '06:00–07:00') + btn(p > .55 ? { en: '✓ Order placed', ar: '✓ تم الطلب' } : { en: 'Place order', ar: 'أرسل الطلب' }, p > .55);
      case 1: return T({ en: 'Order T-2041 accepted', ar: 'قُبل الطلب T-2041' }) + row({ en: 'Tanker', ar: 'الصهريج' }, 'TNK-07') + row({ en: 'Driver', ar: 'السائق' }, L({ en: 'M. Al-Harbi', ar: 'م. الحربي' })) + row({ en: 'Arriving in', ar: 'الوصول خلال' }, `${42 - Math.round(p * 4)} ${L({ en: 'min', ar: 'د' })}`);
      case 2: return T({ en: 'Your tanker is at Station A', ar: 'صهريجك في المحطة أ' }) + row({ en: 'Plate', ar: 'اللوحة' }, p > .5 ? ok({ en: 'matched', ar: 'مطابقة' }) : '…') + row({ en: 'Tag', ar: 'البطاقة' }, p > .7 ? ok({ en: 'matched', ar: 'مطابقة' }) : '…');
      case 3: return T({ en: 'Filling your water', ar: 'تعبئة مياهك' }) + row({ en: 'Loaded', ar: 'المعبأ' }, `${r.station.toFixed(2)} / ${M3(18, 0)}`) + bar(r.station / 18);
      case 4: return T({ en: 'On the way', ar: 'في الطريق' }) + row({ en: 'Arriving in', ar: 'الوصول خلال' }, `${Math.max(1, Math.round(25 * (1 - p)))} ${L({ en: 'min', ar: 'د' })}`) + row({ en: 'Load', ar: 'الحمولة' }, M3(r.level, 2)) + bar(.3 + .7 * p);
      case 5: return T({ en: 'Your tanker has arrived', ar: 'وصل صهريجك' }) + row({ en: 'Location', ar: 'الموقع' }, ok({ en: 'inside your site', ar: 'داخل موقعك' })) + btn(p > .5 ? { en: '✓ Tank ready, confirmed', ar: '✓ تم تأكيد جاهزية الخزان' } : { en: 'My tank is ready', ar: 'خزاني جاهز' }, p > .5);
      case 6: return T({ en: 'Delivering', ar: 'جارٍ التسليم' }) + row({ en: 'Delivered', ar: 'المسلَّم' }, `${r.outlet.toFixed(2)} / ${M3(18, 0)}`) + bar(r.outlet / 18);
      default: return T({ en: 'Digital receipt', ar: 'الإيصال الرقمي' }) + row({ en: 'Delivered', ar: 'المسلَّم' }, M3(17.99, 2)) + row({ en: 'Trip', ar: 'الرحلة' }, L({ en: 'Station A → Al Malqa', ar: 'المحطة أ ← الملقا' })) + row({ en: 'Meters', ar: 'العدادات' }, ok({ en: 'agree · 0.06%', ar: 'متطابقة · 0.06%' })) + row({ en: 'Rate', ar: 'التقييم' }, '★★★★★');
    }
  }
  function renderFilm() {
    const tr = $('#film-track'); if (!tr) return;
    tr.innerHTML = FILM.map((c, i) => `<button data-c="${i}" class="${i === filmCh ? 'on' : ''}" title="${L(c.t)}"><i><b></b></i><span>${i + 1}. ${L(c.s)}</span></button>`).join('');
    $$('button', tr).forEach(b => b.addEventListener('click', () => film && film.chapter(+b.dataset.c)));
    const c = FILM[filmCh];
    $('#film-n').textContent = `${filmCh + 1} / ${FILM.length}`; $('#film-title').textContent = L(c.t); $('#film-text').textContent = L(c.d);
    filmApp = '';
  }
  function paintFilm(s) {
    const tr = $('#film-track'); if (!tr) return;
    $$('button', tr).forEach((b, i) => {
      const a = film.starts[i], e = i + 1 < film.starts.length ? film.starts[i + 1] : film.total;
      b.firstChild.firstChild.style.width = Math.max(0, Math.min(1, (s.t - a) / (e - a))) * 100 + '%';
      b.classList.toggle('on', i === s.chapter);
    });
    $('#film-time').textContent = `${mmss(s.t)} / ${mmss(film.total)}`;
    $('#film-play').textContent = s.playing ? '❚❚' : '▶';
    $('#film-clock').textContent = `06:${String(Math.min(59, Math.floor(s.t / film.total * 40))).padStart(2, '0')}`;
    const html = filmAppHTML(s.chapter, s.readings, s.p); if (html !== filmApp) { filmApp = html; $('#film-app').innerHTML = html; }
    const r = s.readings, on = FILM[s.chapter].m, kmh = lang === 'ar' ? ' كم/س' : ' km/h';
    const m = [['station', { en: 'Station meter', ar: 'عداد المحطة' }, M3(r.station, 2)], ['level', { en: 'Tank level', ar: 'مستوى الخزان' }, M3(r.level, 2)], ['outlet', { en: 'Outlet meter', ar: 'عداد المخرج' }, M3(r.outlet, 2)], ['speed', { en: 'Speed', ar: 'السرعة' }, r.speed + kmh]];
    $('#film-meters').innerHTML = m.map(([k, l, v]) => `<div class="${on.includes(k) ? 'on' : ''}"><span>${L(l)}</span><b>${v}</b></div>`).join('');
  }
  function startFilm() {
    const cv = $('#film-canvas'); if (!cv || !window.MScene || !MScene.film) return;
    film = MScene.film(cv, { chapter: i => { filmCh = i; renderFilm(); }, tick: paintFilm });
    $('#film-play').addEventListener('click', () => film.toggle());
    $('#film-prev').addEventListener('click', () => film.chapter(film.index - 1));
    $('#film-next').addEventListener('click', () => film.chapter(film.index + 1));
    $('#film-restart').addEventListener('click', () => { film.seek(0); film.play(); });
    $('#film-fs').addEventListener('click', () => { const f = $('#film'); if (document.fullscreenElement) document.exitFullscreen(); else if (f.requestFullscreen) f.requestFullscreen(); });
    // Each time the film comes back into view it starts again from the client's order
    new IntersectionObserver(es => { const v = es[0].isIntersecting; if (v && !filmSeen) { film.seek(0); film.play(); } filmSeen = v; }, { threshold: .05 }).observe($('#film'));
  }

  /* ================= Street maps (dashboard and client app) ================= */
  // A schematic Riyadh street map: city blocks, a park, Wadi Hanifa, two main roads and district names
  function mapBase(W, H, P) {
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const cell = W / 15, out = [`<rect width="${W}" height="${H}" fill="${P.land}"/>`];
    for (let x = 0; x < W; x += cell) for (let y = 0; y < H; y += cell * .8) {
      if (rnd() < .12) continue;
      const bw = cell * (.55 + rnd() * .3), bh = cell * .8 * (.5 + rnd() * .3);
      out.push(`<rect x="${(x + cell * .12).toFixed(1)}" y="${(y + cell * .1).toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="${(cell * .08).toFixed(1)}" fill="${rnd() < .5 ? P.block : P.block2}"/>`);
    }
    const k = W / 520, q = H / 260, S = (x, y) => `${(x * k).toFixed(1)} ${(y * q).toFixed(1)}`;
    out.push(`<path d="M${S(105, 0)} C ${S(85, 90)}, ${S(150, 160)}, ${S(100, 260)}" stroke="${P.wadi}" stroke-width="${10 * k}" fill="none" stroke-linecap="round"/>`);
    out.push(`<rect x="${(330 * k).toFixed(1)}" y="${(120 * q).toFixed(1)}" width="${(70 * k).toFixed(1)}" height="${(42 * q).toFixed(1)}" rx="${6 * k}" fill="${P.park}"/>`);
    for (const d of [`M${S(0, 62)} L${S(520, 62)}`, `M${S(250, 0)} L${S(250, 260)}`]) {
      out.push(`<path d="${d}" stroke="${P.casing}" stroke-width="${12 * k}" fill="none"/>`, `<path d="${d}" stroke="${P.road}" stroke-width="${8 * k}" fill="none"/>`);
    }
    for (const d of [`M${S(0, 150)} L${S(520, 150)}`, `M${S(400, 0)} L${S(400, 260)}`, `M${S(0, 225)} L${S(520, 225)}`]) out.push(`<path d="${d}" stroke="${P.street}" stroke-width="${4 * k}" fill="none"/>`);
    const fs = Math.max(7, 10 * k);
    const lbl = (x, y, en, ar, op = 1, rot) => `<text class="maplbl" x="${(x * k).toFixed(1)}" y="${(y * q).toFixed(1)}" fill="${P.label}" fill-opacity="${op}" font-size="${fs}"${rot ? ` transform="rotate(-90 ${(x * k).toFixed(1)} ${(y * q).toFixed(1)})"` : ''}>${L({ en, ar })}</text>`;
    out.push(lbl(262, 22, 'NORTHERN RING RD', 'الطريق الدائري الشمالي', .9), lbl(244, 250, 'KING FAHD RD', 'طريق الملك فهد', .9, true),
      lbl(150, 118, 'Al Olaya', 'العليا'), lbl(340, 145, 'King Abdullah Park', 'حديقة الملك عبدالله', .8),
      lbl(20, 140, 'Wadi Hanifa', 'وادي حنيفة', .8), lbl(300, 205, 'Al Naseem', 'النسيم'));
    // The full-size map has room for more district names
    if (!P.small) out.push(lbl(300, 100, 'Hittin', 'حطين'), lbl(420, 100, 'Al Sahafa', 'الصحافة'), lbl(455, 22, 'RIYADH', 'الرياض', .6));
    return out.join('');
  }
  const MAPDARK = { land: '#0A1A3A', block: '#10244A', block2: '#0E2044', park: '#103B33', wadi: '#123A5E', casing: '#0A1A3A', road: '#22427A', street: '#16305C', label: '#6F8BBE' };
  const MAPLIGHT = { small: true, land: '#EFEBE2', block: '#E3DDCF', block2: '#F7F4EC', park: '#C9E4BC', wadi: '#B9D7EC', casing: '#E0B95A', road: '#F6D47E', street: '#FFFFFF', label: '#6B6455' };
  function renderPhoneMap() {
    const el = $('#ph-map'); if (!el) return;
    el.innerHTML = `<svg viewBox="0 0 300 150" preserveAspectRatio="xMidYMid slice">${mapBase(300, 150, MAPLIGHT)}
      <path d="M20 120 C 90 110, 120 40, 200 50 S 270 30, 285 25" stroke="#13306B" stroke-opacity=".35" stroke-width="6" fill="none" stroke-linecap="round"/>
      <path d="M20 120 C 90 110, 120 40, 165 47" stroke="#EE6A22" stroke-width="6" fill="none" stroke-linecap="round"/>
      <rect x="11" y="111" width="18" height="18" rx="5" fill="#EE6A22" stroke="#fff" stroke-width="2.5"/>
      <circle cx="165" cy="47" r="9" fill="#13306B" stroke="#fff" stroke-width="3"/>
      <circle cx="285" cy="25" r="7" fill="#37D38D" stroke="#fff" stroke-width="3"/>
      <text class="maplbl" x="279" y="45" text-anchor="end" fill="#13306B" font-size="9">${L({ en: 'Your site · Al Malqa', ar: 'موقعك · الملقا' })}</text></svg>`;
  }

  /* ================= Dashboard ================= */
  const MODULES = [
    { id: 'overview', n: 1, t: { en: 'Live overview', ar: 'نظرة مباشرة' } },
    { id: 'orders', n: 2, t: { en: 'Client app and orders', ar: 'تطبيق العميل والطلبات' }, d: { en: 'orders from the client app', ar: 'طلبات من تطبيق العميل' } },
    { id: 'driver', n: 3, t: { en: 'Driver app', ar: 'تطبيق السائق' }, d: { en: 'works offline', ar: 'يعمل دون اتصال' } },
    { id: 'filling', n: 4, t: { en: 'Filling and batch orders', ar: 'التعبئة وأوامر الدفعات' }, d: { en: 'Station A · live', ar: 'المحطة أ · مباشر' } },
    { id: 'telemetry', n: 5, t: { en: 'Tanker telemetry', ar: 'بيانات الصهاريج' }, d: { en: 'GPS, level and outlet', ar: 'الموقع والمستوى والمخرج' } },
    { id: 'recon', n: 6, t: { en: 'Reconciliation', ar: 'المطابقة' } },
    { id: 'alerts', n: 7, t: { en: 'Alerts and actions', ar: 'التنبيهات والإجراءات' } },
    { id: 'reports', n: 8, t: { en: 'Reports, ERP and audit', ar: 'التقارير والربط والتدقيق' }, d: { en: 'exports and audit trail', ar: 'التصدير وسجل التدقيق' } },
  ];
  let dashAuto = true;
  let mod = 'overview', live ={ flow: 182.4, today: 642.7, agree: 99.6 };
  const FLEET = [
    ['TNK-03', '108', 'r', { en: 'En route', ar: 'في الطريق' }, '12.0'], ['TNK-05', '121', 'f', { en: 'Filling', ar: 'تعبئة' }, '7.4'],
    ['TNK-07', '114', 'd', { en: 'Delivering', ar: 'تسليم' }, '18.0'], ['TNK-09', '131', 'h', { en: 'Held · off route', ar: 'معلّق · خارج المسار' }, '17.9'], ['TNK-12', '117', 'i', { en: 'Idle', ar: 'متوقف' }, '0.0'],
  ];
  /* ---- Module screens (sample data) ---- */
  const tile = (k, v, s, cls = '') => `<div class="tile ${cls}"><span>${L(k)}</span><b>${v}</b><small>${L(s)}</small></div>`;
  const tbl = (heads, rows) => `<table class="mini"><tr>${heads.map(h => `<th>${L(h)}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</table>`;
  const st = (c, x) => `<span class="st ${c}">${L(x)}</span>`;
  const okm = x => `<span class="okc">✓ ${L(x)}</span>`;
  const bar = k => `<div class="mbar"><i style="width:${Math.round(k * 100)}%"></i></div>`;
  const MODVIEW = {
    orders: () => `<div class="tiles t4">
        ${tile({ en: 'Orders today', ar: 'طلبات اليوم' }, '46', { en: '+8 vs yesterday', ar: '+8 عن أمس' })}
        ${tile({ en: 'Scheduled', ar: 'مجدولة' }, '12', { en: 'next 24 h', ar: 'خلال 24 ساعة' })}
        ${tile({ en: 'Avg. delivery time', ar: 'متوسط مدة التسليم' }, `38 ${L({ en: 'min', ar: 'د' })}`, { en: 'order to receipt', ar: 'من الطلب إلى الإيصال' })}
        ${tile({ en: 'Client rating', ar: 'تقييم العملاء' }, '4.8 ★', { en: '212 ratings', ar: '212 تقييمًا' })}</div>
      <div class="flowline">${[[{ en: 'Placed', ar: 'مُرسل' }, 3], [{ en: 'Assigned', ar: 'مُسند' }, 4], [{ en: 'Filling', ar: 'تعبئة' }, 2], [{ en: 'En route', ar: 'في الطريق' }, 5], [{ en: 'Tank ready', ar: 'الخزان جاهز' }, 1], [{ en: 'Delivered', ar: 'مُسلَّم' }, 31]].map(([k, n], i) => `<div class="${i === 3 ? 'on' : ''}"><b>${n}</b><span>${L(k)}</span></div>`).join('')}</div>
      <div class="pane" style="margin-top:12px"><h4>${L({ en: 'Latest orders', ar: 'أحدث الطلبات' })}</h4>${tbl(
        [{ en: 'Order', ar: 'الطلب' }, { en: 'Client site', ar: 'موقع العميل' }, { en: 'Volume', ar: 'الكمية' }, { en: 'Window', ar: 'الموعد' }, { en: 'Tanker', ar: 'الصهريج' }, { en: 'Status', ar: 'الحالة' }],
        [['T-2047', L({ en: 'Al Malqa · Villa 14', ar: 'الملقا · فيلا 14' }), M3(18, 0), '06:00–07:00', 'TNK-07', st('r', { en: 'En route · 19 min', ar: 'في الطريق · 19 د' })],
         ['T-2048', L({ en: 'Hittin · Compound B', ar: 'حطين · مجمع ب' }), M3(12, 0), '06:30–07:30', 'TNK-05', st('f', { en: 'Filling', ar: 'تعبئة' })],
         ['T-2049', L({ en: 'Al Sahafa · School 31', ar: 'الصحافة · مدرسة 31' }), M3(18, 0), '07:00–08:00', 'TNK-03', st('i', { en: 'Awaiting tank-ready', ar: 'بانتظار جاهزية الخزان' })],
         ['T-2046', L({ en: 'Al Olaya · Tower 7', ar: 'العليا · برج 7' }), M3(18, 0), '05:30–06:30', 'TNK-12', st('d', { en: 'Delivered · receipt sent', ar: 'سُلّم · أُرسل الإيصال' })],
         ['T-2050', L({ en: 'Al Naseem · Mosque', ar: 'النسيم · مسجد' }), M3(12, 0), '08:00–09:00', '—', st('i', { en: 'Scheduled', ar: 'مجدول' })]])}</div>`,
    driver: () => `<div class="tiles t4">
        ${tile({ en: 'Drivers on shift', ar: 'سائقون في المناوبة' }, '5 / 6', { en: '1 on break', ar: '1 في استراحة' })}
        ${tile({ en: 'Jobs done today', ar: 'مهام منجزة اليوم' }, '31', { en: 'all steps confirmed', ar: 'كل الخطوات مؤكدة' })}
        ${tile({ en: 'Offline events queued', ar: 'أحداث محفوظة دون اتصال' }, '3', { en: 'sync when signal returns', ar: 'تُزامن عند عودة الإشارة' })}
        ${tile({ en: 'Geofence breaches', ar: 'خروج عن النطاق' }, '0', { en: 'this week', ar: 'هذا الأسبوع' })}</div>
      <div class="panes">
        <div class="pane"><h4>${L({ en: 'Drivers now', ar: 'السائقون الآن' })}</h4>${tbl(
          [{ en: 'Driver', ar: 'السائق' }, { en: 'Tanker · job', ar: 'الصهريج · المهمة' }, { en: 'Next step', ar: 'الخطوة التالية' }, { en: 'App', ar: 'التطبيق' }],
          [[L({ en: 'M. Al-Harbi', ar: 'م. الحربي' }), 'TNK-07 · T-2047', L({ en: 'Drive to Al Malqa', ar: 'التوجه إلى الملقا' }), st('d', { en: 'online', ar: 'متصل' })],
           [L({ en: 'S. Al-Qahtani', ar: 'س. القحطاني' }), 'TNK-05 · T-2048', L({ en: 'Filling at Bay 1', ar: 'تعبئة في المسار 1' }), st('d', { en: 'online', ar: 'متصل' })],
           [L({ en: 'A. Al-Otaibi', ar: 'ع. العتيبي' }), 'TNK-03 · T-2049', L({ en: 'Wait for tank-ready', ar: 'انتظار جاهزية الخزان' }), st('r', { en: 'offline · 3 queued', ar: 'دون اتصال · 3 محفوظة' })],
           [L({ en: 'F. Al-Dosari', ar: 'ف. الدوسري' }), 'TNK-12 · —', L({ en: 'Return to Station A', ar: 'العودة إلى المحطة أ' }), st('d', { en: 'online', ar: 'متصل' })]])}</div>
        <div class="pane"><h4>${L({ en: 'TNK-07 · job checklist', ar: 'TNK-07 · قائمة المهمة' })}</h4><ul class="check">
          ${[[1, { en: 'Driver ID confirmed', ar: 'تأكيد هوية السائق' }], [1, { en: 'Plate and tag matched at gate', ar: 'تطابق اللوحة والبطاقة عند البوابة' }], [1, { en: 'Filled 18.00 m³ · valve shut', ar: 'تعبئة 18.00 م³ · أُغلق الصمام' }], [2, { en: 'Drive to Al Malqa · 19 min', ar: 'التوجه إلى الملقا · 19 د' }], [0, { en: 'Client confirms tank ready', ar: 'تأكيد العميل جاهزية الخزان' }], [0, { en: 'Deliver inside geofence', ar: 'التسليم داخل النطاق' }], [0, { en: 'Receipt to client', ar: 'إرسال الإيصال للعميل' }]].map(([s, x]) => `<li class="s${s}">${L(x)}</li>`).join('')}</ul></div>
      </div>`,
    filling: () => `<div class="tiles t4">
        ${tile({ en: 'Bays active', ar: 'المسارات العاملة' }, '2 / 2', { en: 'both interlocks OK', ar: 'كل الأقفال سليمة' })}
        ${tile({ en: 'Filled today', ar: 'المعبأ اليوم' }, `512.4 ${L({ en: 'm³', ar: 'م³' })}`, { en: '29 batches', ar: '29 دفعة' })}
        ${tile({ en: 'Queue', ar: 'الطابور' }, '3', { en: 'tankers waiting', ar: 'صهاريج تنتظر' })}
        ${tile({ en: 'Stopped at gate', ar: 'أُوقف عند البوابة' }, '1', { en: 'tag mismatch · 04:10', ar: 'عدم تطابق البطاقة · 04:10' }, 'alarm')}</div>
      <div class="panes even">
        <div class="pane bay"><h4>${L({ en: 'Bay 1 · filling', ar: 'المسار 1 · تعبئة' })}</h4><div class="big num">7.4 <small>/ ${M3(12, 0)}</small></div>${bar(7.4 / 12)}
          <div class="kv"><span>${L({ en: 'Tanker', ar: 'الصهريج' })}</span><b>TNK-05 · T-2048</b><span>${L({ en: 'Plate · tag', ar: 'اللوحة · البطاقة' })}</span><b>${okm({ en: 'matched', ar: 'مطابقة' })}</b><span>${L({ en: 'Valve sensors', ar: 'حساسات الصمام' })}</span><b>${okm({ en: 'open, confirmed', ar: 'مفتوح، مؤكد' })}</b><span>${L({ en: 'Chute seated', ar: 'تثبيت الأنبوب' })}</span><b>${okm({ en: 'yes (optional sensor)', ar: 'نعم (حساس اختياري)' })}</b></div></div>
        <div class="pane bay"><h4>${L({ en: 'Bay 2 · ready', ar: 'المسار 2 · جاهز' })}</h4><div class="big num">0.0 <small>/ ${M3(18, 0)}</small></div>${bar(0)}
          <div class="kv"><span>${L({ en: 'Next tanker', ar: 'الصهريج التالي' })}</span><b>TNK-09 · T-2051</b><span>${L({ en: 'Gate', ar: 'البوابة' })}</span><b>${L({ en: 'arriving · 3 min', ar: 'يصل خلال 3 د' })}</b><span>${L({ en: 'Valve sensors', ar: 'حساسات الصمام' })}</span><b>${okm({ en: 'shut, confirmed', ar: 'مغلق، مؤكد' })}</b></div></div>
      </div>
      <div class="pane" style="margin-top:12px"><h4>${L({ en: 'Batch log', ar: 'سجل الدفعات' })}</h4>${tbl(
        [{ en: 'Batch', ar: 'الدفعة' }, { en: 'Bay', ar: 'المسار' }, { en: 'Tanker', ar: 'الصهريج' }, { en: 'Target', ar: 'المطلوب' }, { en: 'Loaded', ar: 'المعبأ' }, { en: 'Result', ar: 'النتيجة' }],
        [['B-0612', '2', 'TNK-07', '18.00', '18.00', st('d', { en: 'Closed at target', ar: 'أُغلق عند الهدف' })], ['B-0611', '1', 'TNK-03', '12.00', '11.99', st('d', { en: 'Closed at target', ar: 'أُغلق عند الهدف' })]])}</div>`,
    telemetry: () => `<div class="panes wide">
        <div class="pane"><h4>${L({ en: 'Every tanker, last report', ar: 'كل صهريج، آخر قراءة' })}</h4>${tbl(
          [{ en: 'Tanker', ar: 'الصهريج' }, { en: 'Position', ar: 'الموقع' }, { en: 'Speed', ar: 'السرعة' }, { en: 'Level', ar: 'المستوى' }, { en: 'Outlet', ar: 'المخرج' }, { en: 'Report', ar: 'القراءة' }],
          [['TNK-07', L({ en: 'King Fahd Rd', ar: 'طريق الملك فهد' }), '54 km/h', '18.00', st('d', { en: 'shut', ar: 'مغلق' }), '8 s'],
           ['TNK-05', L({ en: 'Station A · Bay 1', ar: 'المحطة أ · المسار 1' }), '0', '7.40', st('d', { en: 'shut', ar: 'مغلق' }), '4 s'],
           ['TNK-03', L({ en: 'Al Sahafa', ar: 'الصحافة' }), '0', '12.00', st('d', { en: 'shut', ar: 'مغلق' }), '2 min*'],
           ['TNK-09', L({ en: 'Northern Ring Rd', ar: 'الدائري الشمالي' }), '0', '17.90', st('h', { en: 'held · off route', ar: 'معلّق · خارج المسار' }), '6 s'],
           ['TNK-12', L({ en: 'Al Olaya · site', ar: 'العليا · الموقع' }), '0', '0.00', st('f', { en: 'open in geofence', ar: 'مفتوح داخل النطاق' }), '5 s']])}
          <p class="note2">${L({ en: '* offline; readings are held on the tanker and arrive when the signal returns.', ar: '* دون اتصال؛ القراءات محفوظة على الصهريج وتصل عند عودة الإشارة.' })}</p></div>
        <div class="pane"><h4>${L({ en: 'TNK-07 · tank level today (m³)', ar: 'TNK-07 · مستوى الخزان اليوم (م³)' })}</h4>
          <svg class="spark" viewBox="0 0 300 120"><g stroke="#213A6E" stroke-width="1">${[20, 50, 80].map(y => `<line x1="0" x2="300" y1="${y}" y2="${y}"/>`).join('')}</g>
          <path d="M0 105 L20 105 L40 20 L80 20 L95 105 L120 105 L140 20 L190 20 L205 105 L225 105 L245 20 L300 20" fill="none" stroke="#3FB6F0" stroke-width="2.5"/>
          <path d="M0 105 L20 105 L40 20 L80 20 L95 105 L120 105 L140 20 L190 20 L205 105 L225 105 L245 20 L300 20 L300 120 L0 120Z" fill="rgba(63,182,240,.12)"/>
          ${[[40, { en: 'fill', ar: 'تعبئة' }], [95, { en: 'delivery', ar: 'تسليم' }], [205, { en: 'delivery', ar: 'تسليم' }]].map(([x, k]) => `<text x="${x}" y="116" fill="#7F93BA" font-size="9" text-anchor="middle">${L(k)}</text>`).join('')}</svg>
          <ul class="evlog">${[['06:12', { en: 'Left Station A · 18.00 m³', ar: 'غادر المحطة أ · 18.00 م³' }], ['05:58', { en: 'Outlet shut after delivery', ar: 'أُغلق المخرج بعد التسليم' }], ['05:41', { en: 'Outlet opened inside Al Olaya geofence', ar: 'فُتح المخرج داخل نطاق العليا' }], ['05:20', { en: 'Level steady on the road', ar: 'المستوى ثابت في الطريق' }]].map(([tm, x]) => `<li><b class="num">${tm}</b>${L(x)}</li>`).join('')}</ul></div>
      </div>`,
    reports: () => `<div class="panes even">
        <div class="pane"><h4>${L({ en: 'Reports', ar: 'التقارير' })}</h4><div class="rep">
          ${[[{ en: 'Daily delivery report', ar: 'تقرير التسليم اليومي' }, { en: 'today · 46 trips', ar: 'اليوم · 46 رحلة' }, 'PDF · Excel'], [{ en: 'Monthly reconciliation', ar: 'المطابقة الشهرية' }, { en: 'November · 1,284 trips', ar: 'نوفمبر · 1,284 رحلة' }, 'PDF · Excel'], [{ en: 'Electronic delivery notes', ar: 'إشعارات التسليم الإلكترونية' }, { en: 'one per trip, signed', ar: 'لكل رحلة، موقّعة' }, 'PDF'], [{ en: 'Meter agreement by tanker', ar: 'تطابق العدادات لكل صهريج' }, { en: 'last 30 days', ar: 'آخر 30 يومًا' }, 'Excel · CSV'], [{ en: 'Alerts and actions', ar: 'التنبيهات والإجراءات' }, { en: 'last 7 days', ar: 'آخر 7 أيام' }, 'PDF']].map(([n, s, f]) => `<div><span><b>${L(n)}</b><small>${L(s)}</small></span><em>${f}</em></div>`).join('')}</div></div>
        <div class="pane"><h4>${L({ en: 'ERP connection', ar: 'الربط مع نظام ERP' })}</h4>
          <div class="kv"><span>${L({ en: 'System', ar: 'النظام' })}</span><b>SAP S/4HANA</b><span>${L({ en: 'Last sync', ar: 'آخر مزامنة' })}</span><b class="num">06:30</b><span>${L({ en: 'Posted today', ar: 'المرحّل اليوم' })}</span><b>${L({ en: '46 orders · 46 delivery notes', ar: '46 طلبًا · 46 إشعار تسليم' })}</b><span>${L({ en: 'Errors', ar: 'الأخطاء' })}</span><b>${okm({ en: 'none', ar: 'لا يوجد' })}</b><span>${L({ en: 'Other feeds', ar: 'ربط آخر' })}</span><b>WASL · SWA</b></div>
          <h4 style="margin-top:16px">${L({ en: 'Audit trail', ar: 'سجل التدقيق' })}</h4>
          <ul class="evlog">${[['06:31', { en: 'Receipt T-2046 sent · system', ar: 'إرسال إيصال T-2046 · النظام' }], ['06:02', { en: 'Load TNK-09 held · supervisor N. Al-Shehri', ar: 'تعليق حمولة TNK-09 · المشرف ن. الشهري' }], ['05:44', { en: 'Quota raised to 140 m³ · two-person approval', ar: 'رفع الحصة إلى 140 م³ · بموافقة شخصين' }], ['04:10', { en: 'Gate refused unknown tag · system', ar: 'رفض بطاقة غير معروفة · النظام' }]].map(([tm, x]) => `<li><b class="num">${tm}</b>${L(x)}</li>`).join('')}</ul></div>
      </div>`,
  };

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
        <div class="tile alarm"><span>${L({ en: 'Open alerts', ar: 'تنبيهات مفتوحة' })}</span><b>1</b><small>${L({ en: 'off route · TNK-09', ar: 'خارج المسار · TNK-09' })}</small></div>
      </div>
      <div class="panes">
        <div class="pane map"><h4>${L({ en: 'Fleet map', ar: 'خريطة الأسطول' })}</h4>
          <svg viewBox="0 0 520 260" style="border-radius:10px">${mapBase(520, 260, MAPDARK)}
          <path d="M40 210 C 140 200, 170 90, 280 100 S 430 60, 480 50" stroke="#2A4A86" stroke-width="8" fill="none" stroke-linecap="round"/>
          <path d="M280 100 C 300 160, 360 200, 470 215" stroke="#2A4A86" stroke-width="6" fill="none" stroke-linecap="round"/>
          <circle cx="480" cy="50" r="26" fill="none" stroke="#37D38D" stroke-dasharray="4 4"/><circle cx="470" cy="215" r="26" fill="none" stroke="#37D38D" stroke-dasharray="4 4"/>
          <rect x="22" y="192" width="36" height="36" rx="8" fill="#EE6A22"/>
          <text x="66" y="236" fill="#A2B3D2" font-size="13" font-family="IBM Plex Mono">${L({ en: 'Station A · Al Sulay', ar: 'المحطة أ · السلي' })}</text>
          <text x="505" y="92" text-anchor="end" fill="#A2B3D2" font-size="13" font-family="IBM Plex Mono">${L({ en: 'Site 2 · Al Malqa', ar: 'الموقع 2 · الملقا' })}</text>
          <text x="505" y="254" text-anchor="end" fill="#A2B3D2" font-size="13" font-family="IBM Plex Mono">${L({ en: 'Site 1 · Al Rawdah', ar: 'الموقع 1 · الروضة' })}</text>
          <circle id="m1" r="8" fill="#3FB6F0" stroke="#fff" stroke-width="2.5"/><circle id="m2" r="8" fill="#3FB6F0" stroke="#fff" stroke-width="2.5"/>
          <circle cx="330" cy="172" r="9" fill="#FF5A4D" stroke="#fff" stroke-width="2.5"><animate attributeName="r" values="9;13;9" dur="1.2s" repeatCount="indefinite"/></circle>
          </svg></div>
        <div class="pane"><h4>${L({ en: 'Fleet now', ar: 'الأسطول الآن' })}</h4><table class="mini"><tr><th>${L({ en: 'Tanker', ar: 'الصهريج' })}</th><th>${L({ en: 'Driver', ar: 'السائق' })}</th><th>${L({ en: 'Status', ar: 'الحالة' })}</th><th>${L({ en: 'Load m³', ar: 'الحمولة م³' })}</th></tr>
          ${FLEET.map(f => `<tr><td>${f[0]}</td><td>${f[1]}</td><td><span class="st ${f[2]}">${L(f[3])}</span></td><td>${f[4]}</td></tr>`).join('')}</table></div>
      </div>`;
    } else if (mod === 'recon') {
      const rows = [['T-2041', 'TNK-07', 18, 18, 17.99, 'ok'], ['T-2040', 'TNK-03', 12, 11.99, 11.98, 'ok'], ['T-2039', 'TNK-09', 18, 17.95, 0, 'held'], ['T-2038', 'TNK-05', 12, 11.99, 11.98, 'ok'], ['T-2037', 'TNK-12', 18, 18, 16.92, 'gap']];
      main.innerHTML = `<h3>${L(m.t)}<small>${L({ en: 'three meters per trip', ar: 'ثلاثة عدادات لكل رحلة' })}</small></h3>
      <div class="pane"><table class="mini"><tr><th>${L({ en: 'Trip', ar: 'الرحلة' })}</th><th>${L({ en: 'Tanker', ar: 'الصهريج' })}</th><th>${L({ en: 'Station m³', ar: 'المحطة م³' })}</th><th>${L({ en: 'Tank m³', ar: 'الخزان م³' })}</th><th>${L({ en: 'Outlet m³', ar: 'المخرج م³' })}</th><th>${L({ en: 'Result', ar: 'النتيجة' })}</th></tr>
      ${rows.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2].toFixed(2)}</td><td>${r[3].toFixed(2)}</td><td>${r[4] ? r[4].toFixed(2) : '—'}</td><td><span class="st ${r[5] === 'ok' ? 'd' : r[5] === 'held' ? 'r' : 'h'}">${L(r[5] === 'ok' ? { en: 'Agreed · receipt sent', ar: 'متطابقة · أُرسل الإيصال' } : r[5] === 'held' ? { en: 'Held · off-route stop', ar: 'معلّقة · توقف خارج المسار' } : { en: 'Gap 6% · investigate', ar: 'فرق 6% · للتحقيق' })}</span></td></tr>`).join('')}</table></div>
      <p class="muted" style="color:var(--muted);margin-top:14px;font-size:14px">${L({ en: 'A gap is flagged with truck, driver, time and place, so it can be investigated the same day.', ar: 'يُعلَّم أي فرق مع الصهريج والسائق والوقت والمكان، ليُحقق فيه في اليوم نفسه.' })}</p>`;
    } else if (mod === 'alerts') {
      const al = [['h', '05:58', { en: 'Stopped off route · TNK-09', ar: 'توقف خارج المسار · TNK-09' }, { en: 'Load held · awaiting supervisor', ar: 'الحمولة معلّقة · بانتظار المشرف' }], ['r', '05:31', { en: 'Low flow at Bay 2', ar: 'تدفق منخفض في المسار 2' }, { en: 'Resolved by agent · queue re-planned', ar: 'حُل تلقائيًا · أُعيد ترتيب الطابور' }], ['r', '04:47', { en: 'Gateway offline 6 min · TNK-12', ar: 'البوابة دون اتصال 6 دقائق · TNK-12' }, { en: 'Synced · no data lost', ar: 'تمت المزامنة · لا فقد للبيانات' }], ['d', '04:10', { en: 'Plate and tag mismatch at gate', ar: 'عدم تطابق اللوحة والبطاقة' }, { en: 'Barrier stayed down · security told', ar: 'بقي الحاجز مغلقًا · أُبلغ الأمن' }]];
      main.innerHTML = `<h3>${L(m.t)}<small>${L({ en: 'agents resolve the routine', ar: 'الوكلاء يعالجون الروتيني' })}</small></h3>
      <div class="pane"><table class="mini"><tr><th>${L({ en: 'Time', ar: 'الوقت' })}</th><th>${L({ en: 'Event', ar: 'الحدث' })}</th><th>${L({ en: 'What happened', ar: 'ما حدث' })}</th></tr>
      ${al.map(a => `<tr><td>${a[1]}</td><td><span class="st ${a[0]}">${L(a[2])}</span></td><td>${L(a[3])}</td></tr>`).join('')}</table></div>`;
    } else if (MODVIEW[mod]) {
      main.innerHTML = `<h3>${L(m.t)}<small>${L(m.d)}</small></h3>` + MODVIEW[mod]();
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

  /* ================= Contact ================= */
  function renderContact() {
    $('#contact-line').textContent = CONFIG.contactPhone || '';
    if (CONFIG.contactPhone) $('#cta-mail').href = `tel:${CONFIG.contactPhone.replace(/\s/g, '')}`;
  }

  function renderAll() { renderExplorer(); renderFlow(); renderDash(); renderPhoneMap(); renderFilm(); renderContact(); updateChip(chipState, chipK); }

  /* ================= Hero chip, counters, reveals, nav ================= */
  // The hero tanker runs its trip on a loop; the chip shows what it is doing right now
  let chipState = 'fill', chipK = 0, chipText = '';
  const STATE = { fill: { en: 'Filling', ar: 'تعبئة' }, road: { en: 'En route', ar: 'في الطريق' }, drop: { en: 'Discharging', ar: 'تفريغ' }, idle: { en: 'Idle', ar: 'متوقف' } };
  function updateChip(s, k) {
    chipState = s; chipK = k; const el = $('#hero-chip'); if (!el) return;
    let t = `TNK-07 · ${L(STATE[s])}`;
    if (s === 'fill' || s === 'drop') t += ` · ${M3((k || 0) * 18)}`;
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
  const DWELL = { hero: 8000, film: 67000, idea: 11000, explore: 64000, prevent: 12000, data: 17000, platform: 20000, apps: 14000, next: 9000 };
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
    if (window.MScene) {
      try { MScene.hero($('#hero-canvas'), updateChip); } catch (e) { console.warn('3D unavailable', e); }
      try { startFilm(); } catch (e) { console.warn('3D unavailable', e); }
    }
  }
  let initial = 'en';
  try { initial = new URLSearchParams(location.search).get('lang') || localStorage.getItem('mj-lang') || 'en'; } catch (e) { }
  applyLang(initial === 'ar' ? 'ar' : 'en');
  let ok = false; try { ok = sessionStorage.getItem('mj-ok') === '1'; } catch (e) { }
  if (ok) unlock(); else setTimeout(() => $('#gate-pw').focus(), 50);
})();
