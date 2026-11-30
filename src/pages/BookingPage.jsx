import React, { useEffect, useRef, useState } from 'react';
import { CalendarClock, Check, CreditCard, MessageCircle, ShieldCheck, Sparkles, Wifi, Coffee, Car } from 'lucide-react';
import { hotel, local, rooms } from '../data/hotel.js';
import {
  allowedRange,
  demoQuoteFor,
  demoRatePlans,
  demoRoomRate,
  demoScenarioPresets,
  demoStayAvailability,
  formatDay,
  nightsBetween,
  roomOptionsFor,
  roomSlotsFor,
  shiftDay,
  todayInKas,
} from '../lib/booking.js';
import { track } from '../lib/analytics.js';
import { pathFor, titles } from '../lib/routes.js';
import { BookingSearch, bookingLabels, guestCountText, nightCountText } from '../components/BookingSearch.jsx';
import { PageHeading, Photo } from '../components/HotelUI.jsx';

const steps = [
  ['Tarih ve misafir', 'Dates & guests', 'Reisedaten & Gäste'],
  ['Oda ve fiyat planı', 'Rooms & demo rates', 'Zimmer & Demo-Tarife'],
  ['Misafir ve önizleme', 'Guest & demo preview', 'Gast & Demo-Vorschau'],
];

const formatTry = (amount, locale) =>
  new Intl.NumberFormat(locale === 'tr' ? 'tr-TR' : locale === 'de' ? 'de-DE' : 'en-US', {
    style: 'currency',
    currency: 'TRY',
    maximumFractionDigits: 0,
  }).format(amount);

export function BookingPage({ locale, stay, setStay, searchOnArrival }) {
  const t = value => local(value, locale);
  const [step, setStep] = useState(0);
  const [slots, setSlots] = useState([]);
  const [ratePlanId, setRatePlanId] = useState('flexible');
  const [paymentMethod, setPaymentMethod] = useState('hotel');
  const [guest, setGuest] = useState({
    name: '',
    email: '',
    phone: '',
    arrivalWindow: '14:00–17:00',
    note: '',
    cardName: '',
    cardNumber: '',
    cardExpiry: '',
    cardCvc: '',
    accepted: false,
  });
  const [formError, setFormError] = useState('');
  const [confirmed, setConfirmed] = useState(null);

  const heading = useRef(null);
  const firstRender = useRef(true);
  const autoSearched = useRef(false);
  const today = todayInKas();
  const presets = demoScenarioPresets(today);
  const selectedRooms = roomSlotsFor(stay).map((_, index) => rooms.find(entry => entry.id === stay.roomIds[index]));
  const canContinue = slots.length > 0 && slots.every(({ rooms: eligible }, index) => {
    const picked = eligible.find(room => room.id === stay.roomIds[index]);
    if (!picked) return false;
    const avail = demoStayAvailability(picked, stay.checkin, stay.checkout, today);
    const usedElsewhere = slots.reduce((count, _, pos) => count + (pos !== index && stay.roomIds[pos] === picked.id ? 1 : 0), 0);
    return avail.availableUnits - usedElsewhere > 0;
  });

  const roomLabel = ['Oda', 'Room', 'Zimmer'];
  const nights = nightsBetween(stay.checkin, stay.checkout);
  const quote = demoQuoteFor(selectedRooms, nights, ratePlanId);
  const activePlan = quote.plan;

  useEffect(() => {
    if (firstRender.current && step === 0) {
      firstRender.current = false;
      return;
    }
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: 'start' });
  }, [step, confirmed]);

  function runSearch(targetStay = stay) {
    if (!allowedRange(targetStay.checkin, targetStay.checkout, today)) return;
    const next = roomOptionsFor(targetStay);
    setSlots(next);
    setConfirmed(null);
    track('search', { search_term: 'demo_availability' });

    const nextIds = [];
    for (let index = 0; index < next.length; index++) {
      const eligible = next[index].rooms;
      const wantedId = targetStay.roomIds[index];
      const matched = eligible.find(entry => entry.id === wantedId);
      if (!matched) {
        nextIds.push('');
        continue;
      }
      const avail = demoStayAvailability(matched, targetStay.checkin, targetStay.checkout, today);
      const alreadyAssigned = nextIds.filter(id => id === matched.id).length;
      nextIds.push(avail.availableUnits - alreadyAssigned > 0 ? matched.id : '');
    }

    setStay({ ...targetStay, roomIds: nextIds });
    setStep(1);
  }

  useEffect(() => {
    if (!searchOnArrival || autoSearched.current || !allowedRange(stay.checkin, stay.checkout, today)) return;
    autoSearched.current = true;
    runSearch(stay);
  }, [searchOnArrival, stay]);

  function applyDatesAndRefresh(nextCheckin, nextNights) {
    const updatedStay = {
      ...stay,
      checkin: nextCheckin,
      checkout: shiftDay(nextCheckin, Math.max(1, nextNights)),
    };
    runSearch(updatedStay);
  }

  function fillDemoCard() {
    setGuest(prev => ({
      ...prev,
      cardName: prev.name.trim() || 'Lale Misafir Demo',
      cardNumber: '4543 0000 0000 1970',
      cardExpiry: '08/28',
      cardCvc: '197',
    }));
  }

  function buildWhatsappUrl(targetRooms, checkin, checkout, extraLine = '') {
    const lines = [
      'Lale Hotel Kaş — ' + t(['Rezervasyon Talebi', 'Reservation Request', 'Buchungsanfrage']),
      t(['Odalar', 'Rooms', 'Zimmer']) + ': ' + targetRooms.filter(Boolean).map(room => t(room.title)).join(', '),
      t(bookingLabels.dates) + ': ' + checkin + ' – ' + checkout + ' (' + nightCountText(nights, locale) + ')',
      t(bookingLabels.guests) + ': ' + guestCountText(stay, locale),
      t(['Fiyat Planı (Demo Ref)', 'Rate Plan (Demo Ref)', 'Tarif (Demo-Ref)']) + ': ' + t(activePlan.title),
    ];
    if (extraLine) lines.push(extraLine);
    return hotel.whatsapp + '?text=' + encodeURIComponent(lines.join('\n'));
  }

  function completeBooking(event) {
    event.preventDefault();
    setFormError('');
    if (!canContinue) return;
    if (!guest.name.trim() || !guest.email.trim() || !guest.phone.trim()) {
      setFormError(t(['Lütfen ad soyad, e-posta ve telefon alanlarını doldurun.', 'Please enter your full name, email, and phone number.', 'Bitte geben Sie Ihren Namen, Ihre E-Mail-Adresse und Telefonnummer an.']));
      return;
    }
    if (paymentMethod === 'card') {
      const digits = guest.cardNumber.replace(/\s+/g, '');
      if (!guest.cardName.trim() || digits.length < 12 || !guest.cardExpiry.trim() || guest.cardCvc.trim().length < 3) {
        setFormError(t(['Kart önizlemesi için örnek kart butonunu kullanabilir veya geçerli formatta test verisi girebilirsiniz.', 'Use the sample card button or enter valid test format details for the card preview.', 'Nutzen Sie für die Kartenvorschau den Beispiel-Button oder geben Sie gültige Testdaten ein.']));
        return;
      }
    }
    if (!guest.accepted) {
      setFormError(t(['Devam etmek için bilgilendirme ve demo önizleme onayını işaretleyin.', 'Please confirm the privacy and demo preview acknowledgement to continue.', 'Bitte bestätigen Sie den Datenschutz- und Demo-Hinweis, um fortzufahren.']));
      return;
    }

    const code = 'DEMO-LALE-' + new Date().getFullYear() + '-' + String(Math.floor(1000 + Math.random() * 9000));
    const roomAssignments = selectedRooms.filter(Boolean).map((room, idx) => {
      const avail = demoStayAvailability(room, stay.checkin, stay.checkout, today);
      const offsetUnit = Math.min(idx, room.roomNumbers.length - 1);
      const assignedNo = room.roomNumbers[offsetUnit] ?? avail.assignedRoomNumber;
      return {
        title: t(room.title),
        roomNumber: assignedNo,
      };
    });

    track('demo_booking_preview', {
      demo_mode: true,
      nights,
      rate_plan: ratePlanId,
      rooms: selectedRooms.filter(Boolean).map(r => r.id).join(','),
    });

    setConfirmed({
      code,
      guestName: guest.name.trim(),
      guestEmail: guest.email.trim(),
      guestPhone: guest.phone.trim(),
      arrivalWindow: guest.arrivalWindow,
      note: guest.note.trim(),
      paymentMethod,
      total: quote.total,
      planTitle: t(activePlan.title),
      checkin: stay.checkin,
      checkout: stay.checkout,
      nights,
      assignments: roomAssignments,
      whatsappUrl: buildWhatsappUrl(
        selectedRooms,
        stay.checkin,
        stay.checkout,
        t(['Demo Önizleme Kodu', 'Demo Preview Code', 'Demo-Vorschaucode']) + ': ' + code + ' · ' + guest.name.trim()
      ),
    });
  }

  return (
    <>
      <PageHeading
        title={t(titles.booking)}
        description={t([
          '18 odalı butik envanterimiz için interaktif müsaitlik demosu, esnek plan karşılaştırması ve doğrudan otel iletimi.',
          'Interactive availability simulation across our 18-room boutique inventory, flexible demo rates, and direct hotel inquiry.',
          'Interaktive Verfügbarkeits-Demo für unsere 18 Zimmer, Tarifvergleich und direkte Hotelanfrage.',
        ])}
      />
      <div className="wrap booking-page">
        <aside className="booking-demo-banner" aria-label={t(['Müsaitlik demosu bilgilendirmesi', 'Availability demo information', 'Hinweis zur Verfügbarkeits-Demo'])}>
          <div className="demo-banner-copy">
            <span className="demo-pill">
              <Sparkles size={14} aria-hidden="true" />
              {t(['Müsaitlik & Rezervasyon Demosu', 'Availability & Booking Demo', 'Verfügbarkeits- & Buchungsdemo'])}
            </span>
            <p>
              {t([
                'Canlı HMS entegrasyonu öncesinde 18 odamız ve örnek kurlar interaktif olarak simüle edilir. Gerçek kart çekimi yapılmaz; beğendiğiniz planı tek dokunuşla otele iletebilirsiniz.',
                'Prior to live HMS sync, our 18 rooms and sample rates are interactively simulated. No real card charge occurs; you can forward your itinerary straight to the hotel.',
                'Vor der Live-HMS-Anbindung werden unsere 18 Zimmer und Beispielpreise simuliert. Es erfolgt keine echte Belastung; Ihren Wunschaufenthalt können Sie direkt ans Hotel senden.',
              ])}
            </p>
          </div>
          <div className="demo-presets" role="group" aria-label={t(['Hızlı demo senaryoları', 'Quick demo scenarios', 'Schnelle Demo-Szenarien'])}>
            {presets.map(preset => (
              <button
                key={preset.id}
                type="button"
                className="demo-preset-btn"
                data-demo-preset={preset.id}
                onClick={() => runSearch(preset.stay)}
              >
                {t(preset.label)}
              </button>
            ))}
          </div>
        </aside>

        <ol className="booking-steps" aria-label={t(['Rezervasyon adımları', 'Booking steps', 'Buchungsschritte'])}>
          {steps.map((entry, index) => {
            const done = confirmed || index < step;
            const clickable = !confirmed && index < step;
            return (
              <li key={entry[0]} aria-current={!confirmed && step === index ? 'step' : undefined} className={done ? 'step-done' : undefined}>
                {clickable ? (
                  <button type="button" className="step-jump" onClick={() => setStep(index)}>
                    <span><Check size={15} aria-hidden="true" /></span>
                    {t(entry)}
                  </button>
                ) : (
                  <div className="step-label">
                    <span>{done ? <Check size={15} aria-hidden="true" /> : '0' + (index + 1)}</span>
                    {t(entry)}
                  </div>
                )}
              </li>
            );
          })}
        </ol>

        <div className="booking-layout">
          <section className="booking-stage">
            {confirmed ? (
              <div className="booking-confirmed" role="status">
                <div className="confirmed-head">
                  <span className="demo-pill">{t(['DEMO ÖNİZLEME · ÖDEME ALINMADI', 'DEMO PREVIEW · NO CHARGE MADE', 'DEMO-VORSCHAU · KEINE ZAHLUNG'])}</span>
                  <h2 ref={heading} tabIndex="-1">{t(['Konaklama Önizlemeniz Hazır', 'Your Stay Preview Is Ready', 'Ihre Aufenthaltsvorschau ist bereit'])}</h2>
                  <p>
                    {t([
                      'Bu kayıt interaktif rezervasyon akışı önizlemesidir. Kesin oda tahsisi ve güncel fiyat teyidi için aşağıdaki düğmeyle özeti otelimize doğrudan iletebilirsiniz.',
                      'This ticket previews the direct booking experience. To confirm live room allocation and final rates with our team, send your summary below.',
                      'Dieses Ticket zeigt die Vorschau des Buchungsvorgangs. Für die verbindliche Zimmerzuteilung senden Sie die Übersicht direkt an unser Team.',
                    ])}
                  </p>
                </div>

                <dl className="confirmed-grid">
                  <div>
                    <dt>{t(['Önizleme Kodu', 'Preview Code', 'Vorschau-Code'])}</dt>
                    <dd className="confirmed-code">{confirmed.code}</dd>
                  </div>
                  <div>
                    <dt>{t(['Misafir', 'Guest', 'Gast'])}</dt>
                    <dd>{confirmed.guestName} · {confirmed.guestEmail}</dd>
                  </div>
                  <div>
                    <dt>{t(['Giriş / Çıkış', 'Check-in / Check-out', 'Anreise / Abreise'])}</dt>
                    <dd>{formatDay(confirmed.checkin, locale)} (14:00) – {formatDay(confirmed.checkout, locale)} (12:00) · {nightCountText(confirmed.nights, locale)}</dd>
                  </div>
                  <div>
                    <dt>{t(['Fiyat Planı', 'Rate Plan', 'Tarif'])}</dt>
                    <dd>{confirmed.planTitle}</dd>
                  </div>
                  <div>
                    <dt>{t(['Odalar (Örnek Dağılım)', 'Rooms (Sample Allocation)', 'Zimmer (Beispiel-Zuteilung)'])}</dt>
                    <dd>{confirmed.assignments.map(a => a.title + ' (#' + a.roomNumber + ')').join(', ')}</dd>
                  </div>
                  <div>
                    <dt>{t(['Demo Toplam (%15 Avantajlı)', 'Demo Total (15% Direct)', 'Demo-Gesamtbetrag (15% Direkt)'])}</dt>
                    <dd className="confirmed-amount">{formatTry(confirmed.total, locale)}</dd>
                  </div>
                </dl>

                <div className="confirmed-actions">
                  <a className="button" href={confirmed.whatsappUrl} target="_blank" rel="noreferrer">
                    <MessageCircle size={16} aria-hidden="true" />
                    {t(['Bu Talebi Otele İlet (WhatsApp)', 'Send Request to Hotel (WhatsApp)', 'Anfrage ans Hotel senden (WhatsApp)'])}
                  </a>
                  <button type="button" className="button button-outline" onClick={() => { setConfirmed(null); setStep(0); }}>
                    {t(['Yeni demo araması yap', 'Start new demo search', 'Neue Demo-Suche starten'])}
                  </button>
                </div>
                <p className="small muted">{t(['Doğrudan resepsiyon:', 'Direct reception:', 'Direktrezeption:'])} {hotel.phone} · {hotel.email}</p>
              </div>
            ) : (
              <>
                <div className="stage-header">
                  <p className="eyebrow">{'0' + (step + 1) + ' · Lale Hotel Kaş'}</p>
                  <h2 ref={heading} tabIndex="-1">
                    {step === 1 && slots.length === 2 ? t(['İki oda için müsaitlik', 'Availability for two rooms', 'Verfügbarkeit für zwei Zimmer']) : t(steps[step])}
                  </h2>
                </div>

                {step === 0 && (
                  <div className="booking-step-zero">
                    <BookingSearch value={stay} onChange={setStay} onSearch={() => runSearch(stay)} locale={locale} />
                    <ul className="booking-direct-perks">
                      <li><Coffee size={17} aria-hidden="true" /><span>{t(['Açık büfe bahçe kahvaltısı', 'Garden breakfast buffet', 'Frühstücksbuffet im Garten'])}</span></li>
                      <li><Wifi size={17} aria-hidden="true" /><span>{t(['Ücretsiz yüksek hızlı Wi-Fi', 'Complimentary Wi-Fi', 'Kostenloses WLAN'])}</span></li>
                      <li><Car size={17} aria-hidden="true" /><span>{t(['Misafirlere özel otopark', 'Private guest parking', 'Hoteleigener Parkplatz'])}</span></li>
                      <li><CalendarClock size={17} aria-hidden="true" /><span>{t(['Giriş 14:00 · Çıkış 12:00 · Küçük Çakıl ≈ 100 m', 'Check-in 14:00 · Check-out 12:00 · Beach ≈ 100 m', 'Check-in 14:00 · Check-out 12:00 · Strand ≈ 100 m'])}</span></li>
                    </ul>
                  </div>
                )}

                {step === 1 && (
                  <>
                    <div className="booking-context-bar">
                      <div className="context-summary-pills">
                        <span>{formatDay(stay.checkin, locale)} – {formatDay(stay.checkout, locale)}</span>
                        <span>{nightCountText(nights, locale)}</span>
                        <span>{guestCountText(stay, locale)}</span>
                      </div>
                      <button type="button" className="button button-outline context-edit-btn" onClick={() => setStep(0)}>
                        {t(['Tarihleri düzenle', 'Edit dates', 'Daten ändern'])}
                      </button>
                    </div>

                    <div className="rate-plan-switch" role="radiogroup" aria-label={t(['Demo fiyat planı seçimi', 'Demo rate plan selection', 'Demo-Tarifauswahl'])}>
                      {demoRatePlans.map(plan => {
                        const active = ratePlanId === plan.id;
                        return (
                          <label key={plan.id} className={'rate-plan-card' + (active ? ' is-active' : '')}>
                            <input
                              type="radio"
                              name="demoRatePlan"
                              value={plan.id}
                              checked={active}
                              onChange={() => setRatePlanId(plan.id)}
                            />
                            <span className="rate-plan-title">{t(plan.title)}</span>
                            <span className="rate-plan-perk">{t(plan.perk)}</span>
                          </label>
                        );
                      })}
                    </div>

                    <div className="room-results">
                      {slots.map(({ guests, rooms: eligible }, index) => {
                        const slotItems = eligible.map(entry => {
                          const avail = demoStayAvailability(entry, stay.checkin, stay.checkout, today);
                          const usedInOtherSlots = slots.reduce((count, _, pos) => count + (pos !== index && stay.roomIds[pos] === entry.id ? 1 : 0), 0);
                          const remaining = Math.max(0, avail.availableUnits - usedInOtherSlots);
                          return { entry, avail, remaining };
                        });
                        const availableItems = slotItems.filter(item => item.remaining > 0);
                        const soldOutItems = slotItems.filter(item => item.remaining <= 0);

                        return (
                          <div className="slot-block" key={index}>
                            <fieldset className="room-choices">
                              <legend>
                                {slots.length > 1 ? (index + 1) + '. ' + t(roomLabel) : t(roomLabel)}{' '}
                                <span>· {guests} {t(['misafir', 'guests', 'Gäste'])} · {availableItems.length} {t(['müsait kategori', 'categories open', 'Kategorien verfügbar'])}</span>
                              </legend>
                              {availableItems.map(({ entry, avail, remaining }) => {
                                const checked = entry.id === stay.roomIds[index];
                                const { directNightly } = demoRoomRate(entry.id, ratePlanId);
                                const stayPrice = directNightly * Math.max(1, nights);
                                const roomsTag = t([
                                  'Demo stok: ' + remaining + ' / ' + avail.totalUnits + ' oda müsait',
                                  'Demo stock: ' + remaining + ' of ' + avail.totalUnits + ' open',
                                  'Demo-Bestand: ' + remaining + ' von ' + avail.totalUnits + ' frei',
                                ]);
                                const unitNumbersText = entry.roomNumbers.length > 1
                                  ? t(['Oda no', 'Rooms', 'Zimmernr.']) + ': ' + entry.roomNumbers.join(' · ')
                                  : t(['Oda no', 'Room', 'Zimmernr.']) + ': ' + entry.roomNumbers[0];

                                return (
                                  <article className={'booking-room-card' + (checked ? ' is-selected' : '')} key={entry.id}>
                                    <label className="room-choice">
                                      <input
                                        type="radio"
                                        name={'room-' + index}
                                        value={entry.id}
                                        checked={checked}
                                        onChange={() => {
                                          setStay({ ...stay, roomIds: slots.map((_, position) => (index === position ? entry.id : stay.roomIds[position] ?? '')) });
                                        }}
                                      />
                                      <Photo name={entry.photos[0]} alt="" sizes="(min-width: 760px) 220px, 90vw" />
                                      <span className="room-choice-main">
                                        <span className="room-choice-badges">
                                          <span className="room-choice-eyebrow">{local(entry.feature, locale)}</span>
                                          <span className={'inventory-badge' + (remaining === 1 ? ' is-limited' : '')}>{roomsTag}</span>
                                        </span>
                                        <strong className="room-choice-title">{t(entry.title)}</strong>
                                        <span className="room-choice-desc">{t(entry.description)}</span>
                                        <span className="room-choice-meta">
                                          <span>{entry.maxGuests || '2'} {t(['kişiye kadar', 'guests max', 'Gäste max.'])}</span>
                                          <span aria-hidden="true">·</span>
                                          <span>{unitNumbersText}</span>
                                        </span>
                                      </span>
                                      <span className="room-choice-price">
                                        <span className="demo-rate-tag">{t(['Demo Kur', 'Demo Rate', 'Demo-Tarif'])}</span>
                                        <strong>{formatTry(directNightly, locale)}</strong>
                                        <small>/ {t(['gece', 'night', 'Nacht'])}</small>
                                        <span className="room-choice-total">{formatTry(stayPrice, locale)} · {nightCountText(Math.max(1, nights), locale)}</span>
                                        <span className="room-select-state">{checked ? t(['Seçildi ✓', 'Selected ✓', 'Ausgewählt ✓']) : t(['Bu odayı seç', 'Select room', 'Auswählen'])}</span>
                                      </span>
                                    </label>
                                    <div className="room-card-footer-link">
                                      <a className="text-link small" href={pathFor(locale, 'room', entry)} target="_blank" rel="noreferrer">
                                        {t(['Oda fotoğrafları ve detaylar', 'View room photos & details', 'Zimmerfotos & Details ansehen'])}
                                      </a>
                                    </div>
                                  </article>
                                );
                              })}
                            </fieldset>

                            {soldOutItems.length > 0 && (
                              <div className="soldout-demo-section" aria-label={t(['Seçili tarihte dolu oda simülasyonu', 'Demo unavailable rooms for selected dates', 'Demo-ausgebuchte Kategorien'])}>
                                <p className="soldout-heading">{t(['Seçilen tarihlerde demo stok dolu kategoriler', 'Categories marked full in demo for these dates', 'Kategorien in der Demo an diesen Tagen belegt'])}</p>
                                <div className="soldout-list">
                                  {soldOutItems.map(({ entry, avail }) => (
                                    <div className="soldout-card" key={entry.id}>
                                      <Photo name={entry.photos[0]} alt="" sizes="88px" />
                                      <div className="soldout-copy">
                                        <strong>{t(entry.title)}</strong>
                                        <span>
                                          {avail.availableUnits <= 0
                                            ? t(['Demo stok: Seçilen tarihlerde dolu', 'Demo stock: Full on selected dates', 'Demo-Bestand: An diesen Daten belegt'])
                                            : t(['Diğer odanız için seçildiği üzere kalan ünite yok (1/1)', 'Only physical unit selected for your first room (1/1)', 'Einzige Einheit bereits für Ihr erstes Zimmer gewählt'])}
                                        </span>
                                      </div>
                                      {avail.availableUnits <= 0 && avail.nextAvailableStart && (
                                        <button
                                          type="button"
                                          className="button button-outline soldout-shift-btn"
                                          onClick={() => applyDatesAndRefresh(avail.nextAvailableStart, nights)}
                                        >
                                          {t(['Yakın müsait tarih:', 'Try nearest open:', 'Nächster freier Termin:'])}{' '}
                                          {formatDay(avail.nextAvailableStart, locale)}
                                        </button>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {!canContinue && (
                      <p className="small muted" id="room-help">
                        {slots.length === 2
                          ? t(['Devam etmek için her iki oda slotu için de bir kategori seçin.', 'Select a category for both room slots to continue.', 'Wählen Sie für beide Zimmer eine Kategorie aus.'])
                          : t(['Devam etmek için listeden bir oda seçin.', 'Choose a room from the list to continue.', 'Wählen Sie ein Zimmer aus der Liste aus.'])}
                      </p>
                    )}

                    <div className="booking-handoff">
                      {canContinue && (
                        <button
                          type="button"
                          className="button booking-continue"
                          onClick={() => {
                            track('begin_checkout', { demo_mode: true, currency: 'TRY', value: quote.total });
                            setStep(2);
                          }}
                        >
                          {t(['Misafir ve Demo Onay Adımına Geç', 'Continue to Guest & Demo Preview', 'Weiter zu Gast & Demo-Vorschau'])}
                        </button>
                      )}
                      {canContinue && (
                        <a
                          className="button button-outline whatsapp-handoff"
                          href={buildWhatsappUrl(selectedRooms, stay.checkin, stay.checkout)}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <MessageCircle size={16} aria-hidden="true" />
                          {t(['Doğrudan WhatsApp ile Sor', 'Ask Hotel Directly on WhatsApp', 'Direkt per WhatsApp anfragen'])}
                        </a>
                      )}
                    </div>
                  </>
                )}

                {step === 2 && (
                  <form className="guest-form" onSubmit={completeBooking} noValidate>
                    <p className="demo-checkout-note">
                      {t([
                        'Bu adım rezervasyon deneyimini önizlemek içindir. Kart bilgileri sunucuya gönderilmez ve gerçek çekim yapılmaz.',
                        'This step previews the booking experience. No card details are transmitted or charged.',
                        'Dieser Schritt dient der Buchungsvorschau. Es werden keine Zahlungsdaten übertragen oder belastet.',
                      ])}
                    </p>
                    <div className="guest-grid">
                      <label>
                        {t(['Ad soyad', 'Full name', 'Vollständiger Name'])}
                        <input name="guestName" value={guest.name} onChange={e => setGuest({ ...guest, name: e.target.value })} required autoComplete="name" />
                      </label>
                      <label>
                        {t(['E-posta', 'Email', 'E-Mail'])}
                        <input name="guestEmail" type="email" value={guest.email} onChange={e => setGuest({ ...guest, email: e.target.value })} required autoComplete="email" />
                      </label>
                      <label>
                        {t(['Telefon', 'Phone', 'Telefon'])}
                        <input name="guestPhone" type="tel" value={guest.phone} onChange={e => setGuest({ ...guest, phone: e.target.value })} required autoComplete="tel" />
                      </label>
                      <label>
                        {t(['Tahmini varış saati', 'Estimated arrival window', 'Voraussichtliche Ankunft'])}
                        <select name="arrivalWindow" value={guest.arrivalWindow} onChange={e => setGuest({ ...guest, arrivalWindow: e.target.value })}>
                          <option value="14:00–17:00">14:00 – 17:00</option>
                          <option value="17:00–20:00">17:00 – 20:00</option>
                          <option value="20:00+">20:00 +</option>
                        </select>
                      </label>
                      <label className="guest-full">
                        {t(['Özel not (opsiyonel)', 'Special requests (optional)', 'Besondere Wünsche (optional)'])}
                        <input name="guestNote" value={guest.note} onChange={e => setGuest({ ...guest, note: e.target.value })} />
                      </label>
                    </div>

                    <div className="payment-methods" role="radiogroup" aria-label={t(['Demo ödeme tercihi', 'Demo payment preference', 'Demo-Zahlungsart'])}>
                      <label className="payment-option">
                        <input type="radio" name="paymentMethod" value="hotel" checked={paymentMethod === 'hotel'} onChange={() => setPaymentMethod('hotel')} />
                        <ShieldCheck size={17} aria-hidden="true" />
                        <span>{t(['Otelde Ödeme Demosu', 'Pay at Hotel (Demo)', 'Zahlung im Hotel (Demo)'])}</span>
                      </label>
                      <label className="payment-option">
                        <input type="radio" name="paymentMethod" value="card" checked={paymentMethod === 'card'} onChange={() => setPaymentMethod('card')} />
                        <CreditCard size={17} aria-hidden="true" />
                        <span>{t(['Kart Önizleme Demosu', 'Card UI Preview (Demo)', 'Kartenvorschau (Demo)'])}</span>
                      </label>
                    </div>

                    {paymentMethod === 'card' && (
                      <div className="card-fields">
                        <div className="card-demo-toolbar card-full">
                          <span>{t(['Yalnızca görsel test — gerçek kart bilgisi girmeyin', 'Visual demo only — do not enter real card numbers', 'Nur zur Vorschau — keine echten Kartendaten eingeben'])}</span>
                          <button type="button" className="button button-outline demo-autofill-btn" onClick={fillDemoCard}>
                            {t(['Örnek Demo Kartı Doldur', 'Fill Sample Demo Card', 'Demo-Karte einfügen'])}
                          </button>
                        </div>
                        <label className="card-full">
                          {t(['Kart üzerindeki isim', 'Cardholder name', 'Karteninhaber'])}
                          <input name="cardName" value={guest.cardName} onChange={e => setGuest({ ...guest, cardName: e.target.value })} autoComplete="off" />
                        </label>
                        <label className="card-full">
                          {t(['Örnek kart numarası', 'Sample card number', 'Beispiel-Kartennummer'])}
                          <input name="cardNumber" inputMode="numeric" placeholder="4543 0000 0000 1970" value={guest.cardNumber} onChange={e => setGuest({ ...guest, cardNumber: e.target.value })} autoComplete="off" />
                        </label>
                        <label>
                          {t(['Son kullanma (AA/YY)', 'Expiry (MM/YY)', 'Gültig bis (MM/JJ)'])}
                          <input name="cardExpiry" placeholder="08/28" value={guest.cardExpiry} onChange={e => setGuest({ ...guest, cardExpiry: e.target.value })} autoComplete="off" />
                        </label>
                        <label>
                          {t(['Demo CVV', 'Demo CVV', 'Demo-CVV'])}
                          <input name="cardCvc" inputMode="numeric" placeholder="197" maxLength="4" value={guest.cardCvc} onChange={e => setGuest({ ...guest, cardCvc: e.target.value })} autoComplete="off" />
                        </label>
                      </div>
                    )}

                    <label className="terms-check">
                      <input type="checkbox" checked={guest.accepted} onChange={e => setGuest({ ...guest, accepted: e.target.checked })} />
                      <span className="small">
                        {t([
                          'Bu işlemin interaktif demo önizlemesi olduğunu ve gerçek rezervasyon için otel teyidi gerektiğini okudum; KVKK ve iptal koşullarını kabul ediyorum.',
                          'I understand this is an interactive demo preview requiring hotel confirmation for live stays, and I accept the privacy & cancellation policy.',
                          'Ich verstehe, dass dies eine interaktive Demo-Vorschau ist und akzeptiere die Datenschutz- und Stornierungsbedingungen.',
                        ])}{' '}
                        <a className="text-link" href={pathFor(locale, 'cancellation')} target="_blank" rel="noreferrer">
                          {t(titles.cancellation)}
                        </a>
                      </span>
                    </label>

                    {formError && <p className="field-error" role="alert">{formError}</p>}

                    <div className="guest-actions">
                      <button type="submit" className="button booking-submit-demo">
                        {t(['Demo Rezervasyon Önizlemesini Oluştur', 'Generate Demo Stay Preview', 'Demo-Buchungsvorschau erstellen'])}
                      </button>
                      <button type="button" className="button button-outline" onClick={() => setStep(1)}>
                        {t(['Oda seçimine dön', 'Back to rooms', 'Zurück zur Zimmerauswahl'])}
                      </button>
                    </div>
                  </form>
                )}
              </>
            )}
          </section>

          <aside className="stay-summary" aria-label={t(['Konaklama özeti', 'Stay summary', 'Aufenthaltsübersicht'])}>
            <div className="stay-summary-head">
              <h2>{t(['Konaklama Folyosu', 'Stay Folio', 'Aufenthaltsübersicht'])}</h2>
              <span className="folio-badge">{t(['Demo', 'Demo', 'Demo'])}</span>
            </div>
            <dl>
              <div>
                <dt>{t(bookingLabels.dates)}</dt>
                <dd>{stay.checkin ? formatDay(stay.checkin, locale) : '—'}{stay.checkout && ' – ' + formatDay(stay.checkout, locale)}{nights > 0 && ' · ' + nightCountText(nights, locale)}</dd>
              </div>
              <div>
                <dt>{t(bookingLabels.guests)}</dt>
                <dd>{guestCountText(stay, locale)}</dd>
              </div>
              <div>
                <dt>{selectedRooms.length === 2 ? t(['Odalar', 'Rooms', 'Zimmer']) : t(roomLabel)}</dt>
                <dd>{selectedRooms.map((room, index) => <span className="summary-room" key={index}>{selectedRooms.length > 1 && (index + 1) + '. '}{room ? t(room.title) : '—'}</span>)}</dd>
              </div>
              {selectedRooms.some(Boolean) && (
                <div>
                  <dt>{t(['Plan (Demo)', 'Plan (Demo)', 'Tarif (Demo)'])}</dt>
                  <dd>{t(activePlan.title)}</dd>
                </div>
              )}
            </dl>
            {quote.total > 0 && (
              <div className="summary-total">
                <div className="summary-total-row">
                  <span>{t(['Konaklama (Demo Kur)', 'Stay Subtotal (Demo)', 'Zwischensumme (Demo)'])}</span>
                  <span>{formatTry(quote.planSubtotal, locale)}</span>
                </div>
                <div className="summary-total-row">
                  <span>{t(['Doğrudan İndirim (%15 Demo)', 'Direct Perk (15% Demo)', 'Direktvorteil (15% Demo)'])}</span>
                  <span>−{formatTry(quote.directSavings, locale)}</span>
                </div>
                <div className="summary-total-row summary-total-final">
                  <span>{t(['Toplam (Kahvaltı Dahil)', 'Total (Breakfast Incl.)', 'Gesamt (inkl. Frühstück)'])}</span>
                  <span>{formatTry(quote.total, locale)}</span>
                </div>
              </div>
            )}
          </aside>
        </div>
      </div>
    </>
  );
}