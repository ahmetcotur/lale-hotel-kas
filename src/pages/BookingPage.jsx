import React, { useEffect, useRef, useState } from 'react';
import { CalendarClock, Check, MessageCircle, Sparkles, Wifi, Coffee, Car } from 'lucide-react';
import { hotel, local, parkingNote } from '../data/hotel.js';
import { allowedRange, formatDay, nightsBetween, roomOptionsFor } from '../lib/booking.js';
import { pathFor, titles } from '../lib/routes.js';
import { BookingSearch, bookingLabels, guestCountText, nightCountText } from '../components/BookingSearch.jsx';
import { PageHeading, Photo } from '../components/HotelUI.jsx';

const steps = [
  ['Tarih ve misafir', 'Dates & guests', 'Reisedaten & Gäste'],
  ['Oda seçimi', 'Choose rooms', 'Zimmer auswählen'],
  ['Talep özeti', 'Request summary', 'Anfrageübersicht'],
];
const roomLabel = ['Oda', 'Room', 'Zimmer'];
const roomLabels = ['Odalar', 'Rooms', 'Zimmer'];
const inquiry = ['Rezervasyon talebi', 'Reservation inquiry', 'Buchungsanfrage'];
const hotelConfirmation = [
  'Güncel fiyatı ve oda müsaitliğini otelimiz teyit eder. Bu sayfada rezervasyon yapılmaz, ödeme veya kart bilgisi alınmaz.',
  'Our hotel confirms current rates and room availability. This page does not make a reservation or collect payment or card details.',
  'Unser Hotel bestätigt aktuelle Preise und die Zimmerverfügbarkeit. Auf dieser Seite wird weder gebucht noch bezahlt; Kartendaten werden nicht abgefragt.',
];

export function BookingPage({ locale, stay, setStay, searchOnArrival }) {
  const t = value => local(value, locale);
  const [step, setStep] = useState(0);
  const heading = useRef(null);
  const autoSearched = useRef(false);
  const hasNavigated = useRef(false);
  const slots = roomOptionsFor(stay);
  const selectedRooms = slots.map(({ rooms }, index) => rooms.find(room => room.id === stay.roomIds[index]));
  const canContinue = allowedRange(stay.checkin, stay.checkout) && selectedRooms.every(Boolean);
  const nights = nightsBetween(stay.checkin, stay.checkout);
  const roomNames = selectedRooms.filter(Boolean).map(room => t(room.title)).join(', ');
  const guestText = guestCountText(stay, locale).replace(' · ', ', ');
  const whatsappUrl = canContinue ? hotel.whatsapp + '?text=' + encodeURIComponent([
    'Lale Hotel Kaş · ' + t(inquiry),
    t(bookingLabels.dates) + ': ' + stay.checkin + ' – ' + stay.checkout + ' (' + nightCountText(nights, locale) + ')',
    t(bookingLabels.guests) + ': ' + guestText,
    t(roomLabels) + ': ' + roomNames,
    t([
      'Güncel fiyat ve müsaitlik bilgisini paylaşabilir misiniz?',
      'Could you confirm the current price and availability?',
      'Könnten Sie mir bitte den aktuellen Preis und die Verfügbarkeit mitteilen?',
    ]),
  ].join('\n')) : null;

  useEffect(() => {
    if (step === 0 && !hasNavigated.current) return;
    hasNavigated.current = true;
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: 'start' });
  }, [step]);

  function showRooms() {
    if (!allowedRange(stay.checkin, stay.checkout)) return;
    setStep(1);
  }

  useEffect(() => {
    if (!searchOnArrival || autoSearched.current || !allowedRange(stay.checkin, stay.checkout)) return;
    autoSearched.current = true;
    showRooms();
  }, [searchOnArrival, stay.checkin, stay.checkout]);

  return (
    <>
      <PageHeading
        title={t(inquiry)}
        description={t([
          'Tarih ve oda tercihinizi seçin, fiyat ve müsaitlik için otelimize WhatsApp’tan ulaşın.',
          'Choose your dates and preferred rooms, then ask our hotel about rates and availability on WhatsApp.',
          'Wählen Sie Reisedaten und Wunschzimmer und fragen Sie unser Hotel per WhatsApp nach Preis und Verfügbarkeit.',
        ])}
      />
      <div className="wrap booking-page">
        <aside className="booking-demo-banner" aria-label={t(inquiry)}>
          <div className="demo-banner-copy">
            <span className="demo-pill"><Sparkles size={14} aria-hidden="true" />{t(['Doğrudan otele sorun', 'Ask the hotel directly', 'Direkt beim Hotel anfragen'])}</span>
            <p>{t(hotelConfirmation)}</p>
          </div>
        </aside>

        <ol className="booking-steps" aria-label={t(['Talep adımları', 'Inquiry steps', 'Schritte der Anfrage'])}>
          {steps.map((entry, index) => (
            <li key={entry[0]} aria-current={step === index ? 'step' : undefined} className={index < step ? 'step-done' : undefined}>
              {index < step ? (
                <button type="button" className="step-jump" onClick={() => setStep(index)}>
                  <span><Check size={15} aria-hidden="true" /></span>{t(entry)}
                </button>
              ) : (
                <div className="step-label"><span>{'0' + (index + 1)}</span>{t(entry)}</div>
              )}
            </li>
          ))}
        </ol>

        <div className="booking-layout">
          <section className="booking-stage">
            <div className="stage-header">
              <p className="eyebrow">{'0' + (step + 1) + ' · Lale Hotel Kaş'}</p>
              <h2 ref={heading} tabIndex="-1">{t(steps[step])}</h2>
            </div>

            {step === 0 && (
              <div className="booking-step-zero">
                <BookingSearch value={stay} onChange={setStay} onSearch={showRooms} locale={locale} />
                <ul className="booking-direct-perks">
                  <li><Coffee size={17} aria-hidden="true" /><span>{t(['Açık büfe bahçe kahvaltısı', 'Garden breakfast buffet', 'Frühstücksbuffet im Garten'])}</span></li>
                  <li><Wifi size={17} aria-hidden="true" /><span>{t(['Ücretsiz yüksek hızlı Wi-Fi', 'Complimentary Wi-Fi', 'Kostenloses WLAN'])}</span></li>
                  <li><Car size={17} aria-hidden="true" /><span>{t(parkingNote)}</span></li>
                  <li><CalendarClock size={17} aria-hidden="true" /><span>{t(['Giriş 14:00 · Çıkış 12:00', 'Check-in 14:00 · Check-out 12:00', 'Check-in 14:00 · Check-out 12:00'])}</span></li>
                </ul>
              </div>
            )}

            {step === 1 && (
              <>
                <div className="booking-context-bar">
                  <div className="context-summary-pills">
                    <span>{formatDay(stay.checkin, locale)} – {formatDay(stay.checkout, locale)}</span>
                    <span>{nightCountText(nights, locale)}</span>
                    <span>{guestText}</span>
                  </div>
                  <button type="button" className="button button-outline context-edit-btn" onClick={() => setStep(0)}>
                    {t(['Tarihleri düzenle', 'Edit dates', 'Daten ändern'])}
                  </button>
                </div>
                <div className="room-results">
                  {slots.map(({ guests, rooms: eligible }, index) => (
                    <div className="slot-block" key={index}>
                      <fieldset className="room-choices">
                        <legend>
                          {slots.length > 1 ? (index + 1) + '. ' + t(roomLabel) : t(roomLabel)}{' '}
                          <span>· {guests} {t(guests === 1 ? ['misafir', 'guest', 'Gast'] : ['misafir', 'guests', 'Gäste'])}</span>
                        </legend>
                        {eligible.map(entry => {
                          const checked = entry.id === stay.roomIds[index];
                          return (
                            <article key={entry.id} className={'booking-room-card' + (checked ? ' is-selected' : '')}>
                              <label className="room-choice">
                                <input type="radio" name={'slot-' + index} value={entry.id} checked={checked}
                                  onChange={() => setStay({ ...stay, roomIds: slots.map((_, pos) => pos === index ? entry.id : stay.roomIds[pos] ?? '') })} />
                                <Photo name={entry.photos[0]} alt="" sizes="(max-width: 560px) 85vw, 190px" />
                                <span className="room-choice-main">
                                  <strong className="room-choice-title">{t(entry.title)}</strong>
                                  <span className="room-choice-desc">{t(entry.description)}</span>
                                  {(entry.size || entry.maxGuests) && <span className="room-choice-meta">{entry.size && entry.size + ' m²'}{entry.size && entry.maxGuests && ' · '}{entry.maxGuests && entry.maxGuests + ' ' + t(['kişiye kadar', 'guests max', 'Gäste max.'])}</span>}
                                </span>
                                <span className="room-choice-price">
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
                    </div>
                  ))}
                </div>
                {!canContinue && <p className="small muted">{t(['Devam etmek için her oda için bir kategori seçin.', 'Choose a category for each room to continue.', 'Wählen Sie für jedes Zimmer eine Kategorie aus.'])}</p>}
                <div className="booking-handoff">
                  {canContinue && <button type="button" className="button booking-continue" onClick={() => setStep(2)}>
                    {t(['Talep özetini gör', 'Review your inquiry', 'Anfrage prüfen'])}
                  </button>}
                </div>
              </>
            )}

            {step === 2 && canContinue && (
              <div className="booking-confirmed">
                <p>{t([
                  'Henüz talep gönderilmedi. Düğme WhatsApp’ta seçtiğiniz tarihleri, misafir sayısını ve oda tercihlerini içeren düzenlenebilir bir mesaj açar. Mesajı siz gönderirsiniz; fiyat ve müsaitliği otel ekibi teyit eder.',
                  'Nothing has been sent yet. The button opens an editable WhatsApp message with your dates, guest count and room preferences. You send it yourself; the hotel confirms price and availability.',
                  'Die Anfrage wurde noch nicht gesendet. Die Schaltfläche öffnet einen bearbeitbaren WhatsApp-Entwurf mit Reisedaten, Gästezahl und Zimmerwünschen. Sie senden die Nachricht selbst; das Hotel bestätigt Preis und Verfügbarkeit.',
                ])}</p>
                <dl className="confirmed-grid">
                  <div><dt>{t(bookingLabels.dates)}</dt><dd>{formatDay(stay.checkin, locale)} – {formatDay(stay.checkout, locale)} · {nightCountText(nights, locale)}</dd></div>
                  <div><dt>{t(bookingLabels.guests)}</dt><dd>{guestText}</dd></div>
                  <div><dt>{t(roomLabels)}</dt><dd>{roomNames}</dd></div>
                </dl>
                <div className="confirmed-actions">
                  <a className="button whatsapp-handoff" href={whatsappUrl} target="_blank" rel="noreferrer">
                    <MessageCircle size={16} aria-hidden="true" />
                    {t(['WhatsApp’ta talebi aç', 'Open inquiry in WhatsApp', 'Anfrage in WhatsApp öffnen'])}
                  </a>
                  <button type="button" className="button button-outline" onClick={() => setStep(1)}>
                    {t(['Oda seçimine dön', 'Back to rooms', 'Zurück zur Zimmerauswahl'])}
                  </button>
                </div>
                <p className="small muted">
                  <a className="text-link" href={pathFor(locale, 'privacy')}>{t(titles.privacy)}</a>
                  {' · '}<a className="text-link" href={'tel:' + hotel.phone.replace(/\s/g, '')}>{hotel.phone}</a>
                </p>
              </div>
            )}
          </section>

          <aside className="stay-summary" aria-label={t(['Konaklama özeti', 'Stay summary', 'Aufenthaltsübersicht'])}>
            <div className="stay-summary-head"><h2>{t(['Konaklama özeti', 'Stay summary', 'Aufenthaltsübersicht'])}</h2></div>
            <dl>
              <div><dt>{t(bookingLabels.dates)}</dt><dd>{stay.checkin ? formatDay(stay.checkin, locale) : '—'}{stay.checkout && ' – ' + formatDay(stay.checkout, locale)}{nights > 0 && ' · ' + nightCountText(nights, locale)}</dd></div>
              <div><dt>{t(bookingLabels.guests)}</dt><dd>{guestText}</dd></div>
              <div>
                <dt>{t(selectedRooms.length > 1 ? roomLabels : roomLabel)}</dt>
                <dd>{selectedRooms.map((room, index) => <span className="summary-room" key={index}>{selectedRooms.length > 1 && (index + 1) + '. '}{room ? t(room.title) : '—'}</span>)}</dd>
              </div>
            </dl>
            <p className="small muted">{t(['Fiyat ve müsaitlik otel teyidine bağlıdır.', 'Price and availability are subject to hotel confirmation.', 'Preis und Verfügbarkeit werden vom Hotel bestätigt.'])}</p>
          </aside>
        </div>
      </div>
    </>
  );
}
