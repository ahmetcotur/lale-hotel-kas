import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, MapPin, Mail, Moon, Phone, Search, Sun } from 'lucide-react';
import { breakfastShowcase, dayInKasSteps, hotel, hotelHighlights, hotelNearby, hotelPhotography, hotelSpaces, local, parkingNote, rooms, posts, activities } from '../data/hotel.js';
import { guidePhotos, guideCollections } from '../data/kasGuide.js';
import guidePhotoCredits from '../data/guidePhotoCredits.json';
import '../kas-editorial.css';
import { analyticsId, track } from '../lib/analytics.js';
import { pathFor, titles } from '../lib/routes.js';
import { HotelMap, HotelProfileLinks, PageHeading, Photo, PhotoGallery, GuestReviewsPrompt } from '../components/HotelUI.jsx';
import { BookingSearch } from '../components/BookingSearch.jsx';

const story = [
  'Lale Hotel’in hikâyesi 1970’lerde başladı. Ailemizin Kaş’ta kurduğu otel, 2017’de baştan sona yenilendi. Bugün misafirlerimizi yine Küçükçakıl’da, Hükümet Caddesi’ndeki aynı adreste ağırlıyoruz.',
  'The story of Lale Hotel began in the 1970s. Our family’s hotel was fully renovated in 2017. We still welcome guests at the same address on Hükümet Caddesi in Küçükçakıl.',
  'Die Geschichte des Lale Hotels begann in den 1970er-Jahren. 2017 wurde unser Familienhotel umfassend renoviert. Wir empfangen Sie weiterhin an derselben Adresse in der Hükümet Caddesi in Küçükçakıl.',
];

const breakfast = ['Açık büfe kahvaltı', 'Breakfast buffet', 'Frühstücksbuffet'];
const photoLabel = (name, locale) => local(hotelPhotography.find(photo => photo.name === name).label, locale);
const roomCTA = ['Odayı inceleyin', 'View room', 'Zimmer ansehen'];

function BreakfastPhotos({ locale }) {
  return <div className="breakfast-photos">
    {breakfastShowcase.map((name, index) => <Photo key={name} name={name} alt={photoLabel(name, locale)}
      sizes={index === 0 ? '(min-width: 850px) 52vw, 92vw' : '(min-width: 850px) 26vw, 46vw'} />)}
  </div>;
}

function HotelExterior({ locale, priority = false, dayNight = false }) {
  const [phase, setPhase] = useState('day');
  const frameRef = useRef(null);

  useEffect(() => {
    if (!dayNight) return undefined;
    const onPhase = event => {
      if (event.detail === 'day' || event.detail === 'night') setPhase(event.detail);
    };
    window.addEventListener('lale-hotel-phase', onPhase);
    return () => window.removeEventListener('lale-hotel-phase', onPhase);
  }, [dayNight]);

  function selectPhase(next) {
    setPhase(next);
    const fig = frameRef.current;
    if (!fig) return;
    fig.dataset.manual = next;
    fig.dataset.manualY = String(window.scrollY);
    fig.dataset.phase = next;
    fig.style.setProperty('--hotel-night', next === 'night' ? '1' : '0');
  }

  if (dayNight) {
    const dayAlt = local([
      'Lale Hotel Kaş gündüz cephesi, Toros yamacı ve bahçe terası',
      'Lale Hotel Kaş daytime facade with Taurus hillside and garden terrace',
      'Tagesansicht der Fassade des Lale Hotel Kaş mit Taurus-Hang und Gartenterrasse',
    ], locale);
    const nightAlt = local([
      'Lale Hotel Kaş akşam cephesi, ışıklı tabela ve sıcak balkon ışıkları',
      'Lale Hotel Kaş evening facade with illuminated sign and warm balcony lights',
      'Abendansicht des Lale Hotel Kaş mit beleuchtetem Schild und warmem Balkonlicht',
    ], locale);
    return <figure ref={frameRef} className="photo-figure hotel-exterior hotel-exterior-dn" data-hotel-day-night data-phase={phase}>
      <div className="hotel-day-night">
        <Photo name="otel-cephe-gunduz" alt={dayAlt} eager className="hotel-dn-layer hotel-dn-day" sizes="(min-width: 851px) 480px, 92vw" />
        <Photo name="otel-cephe-gece" alt={nightAlt} eager className="hotel-dn-layer hotel-dn-night" sizes="(min-width: 851px) 480px, 92vw" />
      </div>
      <figcaption className="hotel-dn-caption">
        <div className="hotel-dn-meta">
          <span>{local(['Lale Hotel Kaş · Gündüzden akşama', 'Lale Hotel Kaş · Day to evening', 'Lale Hotel Kaş · Vom Tag zum Abend'], locale)}</span>
          <span className="hotel-dn-meter" aria-hidden="true"><span className="hotel-dn-meter-bar" /></span>
        </div>
        <div className="hotel-dn-toggle" role="group" aria-label={local(['Gün ışığı görünümü', 'Lighting view', 'Tageslichtansicht'], locale)}>
          <button type="button" className={'hotel-dn-btn' + (phase === 'day' ? ' is-active' : '')} aria-pressed={phase === 'day'} onClick={() => selectPhase('day')}>
            <Sun size={13} aria-hidden="true" />
            <span>{local(['Gündüz', 'Day', 'Tag'], locale)}</span>
          </button>
          <button type="button" className={'hotel-dn-btn' + (phase === 'night' ? ' is-active' : '')} aria-pressed={phase === 'night'} onClick={() => selectPhase('night')}>
            <Moon size={13} aria-hidden="true" />
            <span>{local(['Akşam', 'Evening', 'Abend'], locale)}</span>
          </button>
        </div>
      </figcaption>
    </figure>;
  }

  const label = photoLabel(hotel.exterior, locale);
  return <figure className="photo-figure hotel-exterior">
    <Photo name={hotel.exterior} alt={label} priority={priority} className="editorial-photo" sizes="(min-width: 850px) 420px, (min-width: 470px) 420px, 92vw" />
    <figcaption>{local(['Lale Hotel Kaş · Bahçeden görünüm', 'Lale Hotel Kaş · View from the garden', 'Lale Hotel Kaş · Blick vom Garten'], locale)}</figcaption>
  </figure>;
}

function HotelSpaceGallery({ names, locale, heading }) {
  const label = local(heading, locale);
  return <section className="hotel-space-gallery">
    <h3>{label}</h3>
    <PhotoGallery grid locale={locale} label={label} photos={names.map(name => ({ name, label: photoLabel(name, locale) }))} />
  </section>;
}

function Link({ locale, page, item, fragment, children, className = 'text-link' }) {
  return <a className={className} href={pathFor(locale, page, item) + (fragment ? '#' + fragment : '')}>{children ?? local(titles[page], locale)}</a>;
}

function RoomCard({ room, locale, heading: Heading = 'h3', featured = false }) {
  return (
    <article className="room-card" data-room-card>
      <a className="room-card-link" href={pathFor(locale, 'room', room)}>
        <div className="card-photo">
          <Photo name={room.photos[0]} alt="" eager={featured} sizes="(min-width: 900px) 34vw, (min-width: 650px) 50vw, 95vw" />
        </div>
        <div className="room-card-body">
          {featured && <span className="room-feature">{local(room.feature, locale)}</span>}
          <Heading>{local(room.title, locale)}</Heading>
          <p>{room.maxGuests ? room.maxGuests + ' ' + local(['kişiye kadar', 'guests maximum', 'Gäste maximal'], locale) : local(['Kapasite için bizimle görüşün', 'Contact us for capacity', 'Kapazität auf Anfrage'], locale)}</p>
          {featured && <p className="room-description">{local(room.description, locale)}</p>}
          <span className="room-card-action">{local(roomCTA, locale)}</span>
        </div>
      </a>
    </article>
  );
}

function FeaturedRooms({ locale }) {
  const runway = useRef(null);
  const rail = useRef(null);
  const direction = useRef(1);
  const [focused, setFocused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [interacting, setInteracting] = useState(false);
  const title = local(titles.rooms, locale);
  const featured = rooms;

  useEffect(() => {
    const preference = matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(preference.matches);
    update();
    preference.addEventListener('change', update);
    return () => preference.removeEventListener('change', update);
  }, []);

  function move(amount, auto = false) {
    if (runway.current?.dataset.scrollActive === 'true') {
      const stickyEl = runway.current.querySelector('.home-rooms-sticky');
      const stickyTop = Math.round(parseFloat(stickyEl ? getComputedStyle(stickyEl).top : '') || 72);
      const stageH = stickyEl?.offsetHeight || (window.innerHeight - stickyTop);
      const startY = window.scrollY + runway.current.getBoundingClientRect().top - stickyTop;
      const travel = Math.max(0, runway.current.offsetHeight - stageH);
      const stepY = travel / Math.max(1, featured.length - 1);
      const targetY = Math.max(startY, Math.min(window.scrollY + stepY * amount, startY + travel));
      window.scrollTo({ top: targetY, behavior: reducedMotion ? 'instant' : 'smooth' });
      return;
    }
    const list = rail.current;
    if (!list) return;
    const cards = list.querySelectorAll('[data-room-card]');
    const { scrollLeft, scrollWidth, clientWidth } = list;
    const end = scrollWidth - clientWidth;
    const step = cards.length > 1 ? cards[1].offsetLeft - cards[0].offsetLeft : 0;
    if (end < 2 || !step) return;
    const target = scrollLeft + step * amount;
    list.scrollTo({ left: Math.max(0, Math.min(target, end)), behavior: reducedMotion ? 'instant' : 'smooth' });
    if (auto) direction.current = target >= end - 2 ? -1 : target <= 2 ? 1 : amount;
  }

  useEffect(() => {
    if (reducedMotion || interacting || focused || runway.current?.dataset.scrollActive === 'true') return;
    const observer = new IntersectionObserver(([entry]) => {
      clearInterval(timer);
      if (entry.isIntersecting) timer = setInterval(() => {
        if (!document.hidden && runway.current?.dataset.scrollActive !== 'true') move(direction.current, true);
      }, 5600);
    }, { threshold: .25 });
    let timer;
    if (rail.current) observer.observe(rail.current);
    return () => {
      observer.disconnect();
      clearInterval(timer);
    };
  }, [focused, reducedMotion, interacting]);

  return (
    <section id={local(['odalarimiz', 'our-rooms', 'unsere-zimmer'], locale)} ref={runway} className="section section-sand home-rooms" data-rooms-runway>
      <div className="home-rooms-sticky">
        <div className="wrap home-rooms-inner">
          <div className="section-heading">
            <div><p className="eyebrow">{local(['Kendinize bir yer seçin', 'Find your place', 'Finden Sie Ihren Platz'], locale)}</p><h2>{local(['Sizin Kaş pencereniz.', 'Your window onto Kaş.', 'Ihr Fenster nach Kaş.'], locale)}</h2></div>
            <div className="room-rail-controls">
              <span className="rooms-counter" data-rooms-counter aria-hidden="true">01 / {String(featured.length).padStart(2, '0')}</span>
              <Link locale={locale} page="rooms">{local(['Tüm odalar', 'All rooms', 'Alle Zimmer'], locale)}</Link>
              <button type="button" className="icon-button" onClick={() => move(-1)} aria-label={local(['Önceki oda', 'Previous room', 'Vorheriges Zimmer'], locale)}><ChevronLeft size={19} aria-hidden="true" /></button>
              <button type="button" className="icon-button" onClick={() => move(1)} aria-label={local(['Sonraki oda', 'Next room', 'Nächstes Zimmer'], locale)}><ChevronRight size={19} aria-hidden="true" /></button>
            </div>
          </div>
          <div className="rooms-progress" aria-hidden="true"><span className="rooms-progress-bar" data-rooms-bar /></div>
          <div className="room-rail" ref={rail} onPointerDown={() => setInteracting(true)} onPointerUp={event => { if (event.pointerType !== 'mouse') setInteracting(false); }} onPointerCancel={() => setInteracting(false)} onPointerEnter={event => {
            if (event.pointerType === 'mouse') setInteracting(true);
          }} onPointerLeave={() => setInteracting(false)} onFocus={() => setFocused(true)} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }} aria-label={title}>
            <div className="room-rail-track" data-rooms-track>
              {featured.map(room => <RoomCard room={room} locale={locale} key={room.id} featured />)}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function HomeBookingSearch({ locale, stay, setStay, onSearch }) {
  const slot = useRef(null);
  const form = useRef(null);
  const [docked, setDocked] = useState(false);
  useEffect(() => {
    const header = document.querySelector('.site-header');
    let headerHeight = header?.getBoundingClientRect().height || 76;
    const syncDocked = () => {
      if (!slot.current) return;
      setDocked(slot.current.getBoundingClientRect().bottom < headerHeight);
    };
    const measure = () => {
      if (!slot.current) return;
      headerHeight = header?.getBoundingClientRect().height || 76;
      slot.current.style.setProperty('--dock-header', headerHeight + 'px');
      syncDocked();
    };
    measure();
    const resize = new ResizeObserver(measure);
    if (header) resize.observe(header);
    window.addEventListener('scroll', syncDocked, { passive: true });
    window.addEventListener('resize', measure, { passive: true });
    return () => {
      resize.disconnect();
      window.removeEventListener('scroll', syncDocked);
      window.removeEventListener('resize', measure);
    };
  }, []);
  useEffect(() => {
    if (docked || !slot.current || !form.current) return;
    const syncHeight = () => {
      if (!slot.current || !form.current) return;
      slot.current.style.minHeight = form.current.offsetHeight + 'px';
    };
    syncHeight();
    const resize = new ResizeObserver(syncHeight);
    resize.observe(form.current);
    return () => resize.disconnect();
  }, [docked]);
  return <div ref={slot} id="stay-search" className="wrap home-search-slot">
    <div ref={form} className={'home-search' + (docked ? ' booking-docked' : '')}>
      <BookingSearch locale={locale} value={stay} onChange={setStay} onSearch={onSearch} />
    </div>
  </div>;
}

function DayInKasScene({ locale }) {
  return (
    <section id={local(['lalede-bir-gun', 'a-day-at-lale', 'ein-tag-im-lale'], locale)} className="wrap section day-scene" data-day-scene aria-labelledby="story-intro-title">
      <div className="day-scene-header">
        <p className="eyebrow">{local(['Akdeniz’de bir günün ritmi', 'The rhythm of a day in Kaş', 'Der Rhythmus eines Tages in Kaş'], locale)}</p>
        <h2 id="story-intro-title">{local(['Bazı yerlere varılmaz. Yerleşilir.', 'Some places feel like you already belong.', 'Manche Orte fühlen sich gleich vertraut an.'], locale)}</h2>
        <p>{local(['Sabah deniz. Öğleden sonra begonvillerin gölgesi. Akşam, Kaş sokakları. Burada gün, kendi ritmini bulur.', 'Mornings by the sea. Afternoons beneath bougainvillea. Evenings in the streets of Kaş. Here, the day finds its own rhythm.', 'Morgens das Meer. Nachmittags im Schatten der Bougainvilleen. Abends die Gassen von Kaş. Hier findet der Tag seinen eigenen Rhythmus.'], locale)}</p>
      </div>
      <div className="day-scene-grid">
        <div className="day-stage-visual" data-day-visual aria-hidden="true">
          <div className="day-stage-frames">
            {dayInKasSteps.map((step, index) => (
              <figure key={step.photo} className="day-frame" data-day-frame={index}>
                <Photo name={step.photo} alt="" eager sizes="(min-width: 900px) 46vw, 92vw" />
                <figcaption className="day-frame-badge">
                  <span>{local(step.time, locale)}</span>
                  <span>{local(step.place, locale)}</span>
                </figcaption>
              </figure>
            ))}
          </div>
          <div className="day-stage-meter">
            <span className="day-stage-bar" data-day-bar />
          </div>
        </div>
        <div className="day-steps">
          {dayInKasSteps.map((step, index) => (
            <article key={step.photo} id={step.id ? local(step.id, locale) : undefined} className="day-step" data-day-step={index} data-active={index === 0 ? 'true' : undefined}>
              <figure className="day-step-photo">
                <Photo name={step.photo} alt={photoLabel(step.photo, locale)} className="editorial-photo" sizes="(min-width: 900px) 44vw, 92vw" />
              </figure>
              <p className="eyebrow day-step-time">{local(step.time, locale)} · {local(step.place, locale)}</p>
              <h3>{local(step.title, locale)}</h3>
              <p>{local(step.text, locale)}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function HeroSlides({ locale }) {
  const slides = hotel.heroSlides ?? [hotel.hero];
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (slides.length < 2) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let timer;
    const start = () => {
      clearInterval(timer);
      if (!reduced.matches) {
        timer = setInterval(() => {
          setActive(current => (current + 1) % slides.length);
        }, 7500);
      }
    };
    start();
    reduced.addEventListener('change', start);
    return () => {
      clearInterval(timer);
      reduced.removeEventListener('change', start);
    };
  }, [slides.length]);

  return (
    <>
      <div className="hero-slides">
        {slides.map((name, index) => (
          <div
            key={name}
            className={'hero-slide' + (index === active ? ' is-active' : '')}
            aria-hidden={index !== active || undefined}
          >
            <Photo
              name={name}
              alt={index === 0 ? photoLabel(name, locale) : ''}
              priority={index === 0}
              eager={index > 0}
              className={index === 0 ? 'hero-image' : 'hero-slide-image'}
            />
          </div>
        ))}
      </div>
      {slides.length > 1 && (
        <div className="hero-slide-dots" role="group" aria-label={local(['Hero görselleri', 'Hero photos', 'Hero-Fotos'], locale)}>
          {slides.map((name, index) => (
            <button
              key={name}
              type="button"
              className={'hero-slide-dot' + (index === active ? ' is-active' : '')}
              aria-pressed={index === active}
              aria-label={local(['Görsel', 'Photo', 'Foto'], locale) + ' ' + (index + 1) + ' / ' + slides.length}
              onClick={() => setActive(index)}
            />
          ))}
        </div>
      )}
    </>
  );
}

export function HomePage({ locale, stay, setStay, onSearch }) {
  return (
    <>
      <section id={local(['ana-sayfa', 'home', 'startseite'], locale)} className="hero story-hero">
        <HeroSlides locale={locale} />
        <div className="wrap hero-content">
          <div className="hero-copy">
            <p className="eyebrow hero-location">Küçükçakıl · Kaş · {local(['1970’lerden beri', 'Since the 1970s', 'Seit den 1970ern'], locale)}</p>
            <h1>{local(['Biraz Kaş. Biraz yavaş.', 'A little Kaş. A slower pace.', 'Ein wenig Kaş. Ein wenig Ruhe.'], locale)}</h1>
            <p className="hero-description">{local(['Meis’e karşı, Küçükçakıl’da bir aile oteli.', 'A family hotel in Küçükçakıl, facing Meis.', 'Ein Familienhotel in Küçükçakıl, gegenüber Meis.'], locale)}</p>
            <div className="hero-actions">
              <a className="button" href="#stay-search">{local(['Tarih seçin', 'Choose dates', 'Reisedaten wählen'], locale)}</a>
              <Link locale={locale} page="rooms" className="button button-light">{local(['Odaları keşfedin', 'Explore rooms', 'Zimmer entdecken'], locale)}</Link>
            </div>
          </div>
        </div>
      </section>
      <div className="garden-transition" aria-hidden="true" />
      <HomeBookingSearch locale={locale} stay={stay} setStay={setStay} onSearch={onSearch} />
      <DayInKasScene locale={locale} />
      <div className="scroll-watermark" data-scroll-watermark aria-hidden="true">
        <div className="scroll-watermark-track" data-watermark-track>
          <svg className="scroll-watermark-svg" viewBox="0 0 3100 140" aria-hidden="true" focusable="false">
            <text x="0" y="112">LALE HOTEL KAŞ <tspan>·</tspan> KÜÇÜKÇAKIL <tspan>·</tspan> LALE HOTEL KAŞ</text>
          </svg>
        </div>
      </div>

      <section id={local(['hakkimizda', 'about-us', 'uber-uns'], locale)} className="wrap section home-hotel">
        <div className="home-hotel-stage">
          <div className="home-story">
          <div>
            <span className="eyebrow">Lale Hotel Kaş</span>
            <h2>{local(['Bir aile. Bir adres. Bir dolu hatıra.', 'One family. One place. So many memories.', 'Eine Familie. Ein Ort. Viele Erinnerungen.'], locale)}</h2>
            <p>{local(story, locale)}</p>
            <p>{local(['Sabah açık büfe kahvaltıdan sonra Küçük Çakıl’a yüzmeye inebilir, akşam yemeği için liman çevresine yürüyebilirsiniz. Otelde ücretsiz Wi-Fi bulunuyor.', 'After the breakfast buffet, head down to Küçük Çakıl for a swim. In the evening, walk to the harbour for dinner. The hotel offers free Wi-Fi.', 'Nach dem Frühstücksbuffet können Sie zum Baden nach Küçük Çakıl hinuntergehen. Abends erreichen Sie die Restaurants am Hafen zu Fuß. Das Hotel bietet kostenloses WLAN.'], locale)}</p>
            <div className="home-hotel-links">
              <Link locale={locale} page="about" />
              <Link locale={locale} page="gallery">{local(['Otel fotoğrafları', 'Hotel photos', 'Hotelfotos'], locale)}</Link>
            </div>
          </div>
          <HotelExterior locale={locale} dayNight />
          </div>
        </div>
        <div className="home-nearby">
          <h3>{local(['Otele ne kadar yakın?', 'How far from the hotel?', 'Wie weit ist es vom Hotel?'], locale)}</h3>
          <ul>
            {hotelNearby.map(({ label, distance, destination }) => {
              const route = new URLSearchParams({ api: '1', origin: hotel.name + ', Hükümet Caddesi 19, Kaş', destination, travelmode: 'walking' });
              return <li key={destination}>
                <a href={'https://www.google.com/maps/dir/?' + route} target="_blank" rel="noreferrer">
                  <span className="nearby-distance">≈ {local(distance, locale)}</span>
                  <span>{local(label, locale)}</span>
                </a>
              </li>;
            })}
          </ul>
          <p className="small muted">{local(['Mesafeler yaklaşıktır. Yürüyüş rotası için konumu seçin.', 'Distances are approximate. Select a place for walking directions.', 'Die Entfernungen sind Richtwerte. Wählen Sie ein Ziel für die Route zu Fuß.'], locale)}</p>
          <p className="home-parking-note">{local(parkingNote, locale)}</p>
        </div>

      </section>

      <FeaturedRooms locale={locale} />

      <section className="wrap section split-section home-breakfast">
        <div className="breakfast-copy">
          <p className="eyebrow">{local(breakfast, locale)}</p><h2>{local(['Güne yetişmeyin. Tadını çıkarın.', 'No rush. Just breakfast.', 'Keine Eile. Erst einmal Frühstück.'], locale)}</h2>
          <p>{local(['Otelimizde kahvaltı açık büfe olarak servis edilir.', 'Breakfast is served buffet-style at the hotel.', 'Im Hotel servieren wir das Frühstück als Buffet.'], locale)}</p>
          <Link locale={locale} page="gallery" fragment="breakfast">{local(['Kahvaltı fotoğrafları', 'Breakfast photos', 'Frühstücksfotos'], locale)}</Link>
        </div>
        <BreakfastPhotos locale={locale} />
      </section>

      <section className="story-seascape">
        <Photo name="meis-balkon-yeni" alt={photoLabel('meis-balkon-yeni', locale)} sizes="100vw" />
        <div className="wrap"><p className="eyebrow">{local(['Karşınızda Meis', 'Across the water, Meis', 'Gegenüber liegt Meis'], locale)}</p><h2>{local(['Manzaraya biraz zaman ayırın.', 'Make time for the view.', 'Nehmen Sie sich Zeit für den Ausblick.'], locale)}</h2></div>
      </section>
      <section className="wrap section home-spaces">
        <h2>{local(['Bahçe, teras ve manzara', 'Garden, terrace and sea views', 'Garten, Terrasse und Meerblick'], locale)}</h2>
        <div className="home-hotel-photos">
          {hotelHighlights.map(({ photo, title, text }) => <figure className="photo-figure" key={photo}>
            <Photo name={photo} alt={photoLabel(photo, locale)} className="editorial-photo" sizes="(min-width: 850px) 30vw, (min-width: 601px) 45vw, 92vw" />
            <figcaption>
              <h3>{local(title, locale)}</h3>
              <p>{local(text, locale)}</p>
            </figcaption>
          </figure>)}
        </div>
      </section>

      <section id={local(['aktiviteler', 'activities', 'aktivitaten'], locale)} className="section home-guide">
        <div className="wrap section-heading"><h2>{local(titles.guide, locale)}</h2><Link locale={locale} page="guide">{local(['Rehberi açın', 'Open the guide', 'Reiseführer öffnen'], locale)}</Link></div>
        <div className="wrap guide-preview">{posts.map(post => <PostCard key={post.id} post={post} locale={locale} />)}</div>
      </section>

      <GuestReviewsPrompt locale={locale} />

      <section id={local(['iletisim', 'contact-us', 'kontaktiere-uns'], locale)} className="wrap section location-strip">
        <div><h2>{local(['Küçükçakıl’da buluşalım', 'Find us in Küçükçakıl', 'So finden Sie uns in Küçükçakıl'], locale)}</h2><p>{hotel.address}</p></div>
        <HotelProfileLinks locale={locale} directions />
      </section>
    </>
  );
}

export function RoomsPage({ locale }) {
  const [capacity, setCapacity] = useState(0);
  const matchingRooms = rooms.filter(room => room.maxGuests === null || room.maxGuests >= capacity);
  return (
    <>
      <PageHeading title={local(titles.rooms, locale)} description={local(['18 oda, 9 farklı oda tipi. Kaş konaklamanız için size uygun odayı seçin.', '18 rooms, 9 room types. Find your place in Kaş.', '18 Zimmer, 9 Zimmertypen. Finden Sie Ihren Platz in Kaş.'], locale)} />
      <section className="wrap section section-topless"><div className="room-filter"><label htmlFor="room-capacity">{local(['Kaç kişi konaklayacaksınız?', 'How many guests?', 'Wie viele Gäste?'], locale)}</label><select id="room-capacity" value={capacity} onChange={event => setCapacity(Number(event.target.value))}><option value="0">{local(['Tüm odalar', 'All rooms', 'Alle Zimmer'], locale)}</option>{[...new Set(rooms.map(room => room.maxGuests).filter(Boolean))].sort((a,b) => a-b).map(count => <option key={count} value={count}>{count} {local(['kişi', 'guests', 'Gäste'], locale)}</option>)}</select><span role="status">{matchingRooms.length} {local(['oda kategorisi', 'room categories', 'Zimmerkategorien'], locale)}</span></div><div className="card-grid" data-room-grid>{matchingRooms.map(room => <RoomCard room={room} locale={locale} key={room.id} heading="h2" />)}</div></section>
    </>
  );
}

export function RoomPage({ locale, item: room, stay, setStay }) {
  const title = local(room.title, locale);
  return (
    <>
      <PageHeading title={title}><Link locale={locale} page="rooms" /></PageHeading>
      <section className="wrap room-detail section section-topless">
        <div><PhotoGallery locale={locale} label={title} photos={room.photos.map(name => ({ name }))} /><p className="small muted">{local(room.photoMappingStatus === 'hotel-overview' ? ['Otelin genel görünümü.', 'General view of the hotel.', 'Allgemeine Hotelansicht.'] : ['Fotoğraflar ilgili eski oda kategorisinden örneklerdir; oda düzeni değişebilir.', 'Photos show the related previous room category; layouts may vary.', 'Fotos zeigen die bisherige verwandte Zimmerkategorie; die Aufteilung kann variieren.'], locale)}</p></div>
        <aside className="room-facts">
          <p>{local(room.description, locale)}</p>
          <dl>

            <div><dt>{local(['Kapasite', 'Capacity', 'Belegung'], locale)}</dt><dd>{room.maxGuests || local(['Teyit edilecek', 'To be confirmed', 'Noch zu bestätigen'], locale)}</dd></div>
            <div><dt>{local(['Özellik', 'Feature', 'Merkmal'], locale)}</dt><dd>{local(room.feature, locale)}</dd></div>
          </dl>
          <div className="room-date-search"><h3>{local(['Bu oda için tarih seçin', 'Choose dates for this room', 'Reisedaten für dieses Zimmer'], locale)}</h3><BookingSearch locale={locale} value={stay} onChange={setStay} onSearch={() => {
              setStay({ ...stay, roomIds: [room.id] });
              window.location.assign(pathFor(locale, 'booking') + '?search=1&room=' + room.id);
            }} /></div>
        </aside>
      </section>
      <section className="section section-sand"><div className="wrap"><div className="section-heading"><h2>{local(['Diğer odalar', 'Other rooms', 'Weitere Zimmer'], locale)}</h2></div><div className="card-grid" data-room-grid>{rooms.filter(entry => entry !== room).slice(0, 3).map(entry => <RoomCard key={entry.id} locale={locale} room={entry} />)}</div></div></section>
    </>
  );
}

export function AboutPage({ locale }) {
  return (
    <>
      <PageHeading title={local(titles.about, locale)} description={local(['1970’lerden bugüne, Küçükçakıl’da aynı adreste bir aile hikâyesi.', 'A family story at the same address in Küçükçakıl since the 1970s.', 'Eine Familiengeschichte an derselben Adresse in Küçükçakıl seit den 1970ern.'], locale)} />
      <section className="wrap section section-topless split-section">
        <HotelExterior locale={locale} priority />
        <div><h2>{local(['Küçükçakıl’daki adresiniz', 'Our address in Küçükçakıl', 'Unsere Adresse in Küçükçakıl'], locale)}</h2><p>{local(story, locale)}</p><Link locale={locale} page="contact" /></div>
      </section>
      <div className="wrap section section-topless">
        <HotelSpaceGallery names={hotelSpaces.entrance} locale={locale}
          heading={['Dış cephe ve giriş', 'Exterior and entrance', 'Fassade und Eingang']} />
      </div>
      <section className="wrap section section-topless split-section">
        <div>
          <h2>{local(breakfast, locale)}</h2>
          <p>{local(['Kahvaltı açık büfe servis edilir. Kahvaltının konaklama ücretine dahil olup olmadığını otelden öğrenebilirsiniz.', 'Breakfast is served as a buffet. Ask the hotel whether it is included in your room rate.', 'Das Frühstück wird als Buffet serviert. Ob es im Zimmerpreis enthalten ist, erfahren Sie beim Hotel.'], locale)}</p>
          <Link locale={locale} page="gallery" fragment="breakfast">{local(['Kahvaltı galerisini aç', 'View the breakfast gallery', 'Frühstücksgalerie ansehen'], locale)}</Link>
        </div>
        <BreakfastPhotos locale={locale} />
      </section>
      <div className="wrap section section-topless">
        <HotelSpaceGallery names={hotelSpaces.lobby} locale={locale}
          heading={['Lobi ve oturma alanı', 'Lobby and seating area', 'Lobby und Sitzbereich']} />
      </div>
      <section className="section section-sand">
        <div className="wrap split-section">
          <div>
            <h2>{local(['Bahçe ve teras', 'Garden and terrace', 'Garten und Terrasse'], locale)}</h2>
            <p>{local(['Otelin bahçe terasında begonvillerin arasında açık hava masaları ve oturma alanları bulunuyor. Balkon çekimleri ise Kaş kıyısını ve karşıdaki Meis Adası’nı gösteriyor.', 'The hotel’s garden terrace has outdoor tables and seating among the bougainvillea. Our balcony photos show the Kaş coast and the island of Meis across the water.', 'Auf der Gartenterrasse stehen Tische und Sitzplätze zwischen Bougainvilleen. Die Balkonfotos zeigen die Küste von Kaş und die gegenüberliegende Insel Meis.'], locale)}</p>
            <Link locale={locale} page="gallery" />
          </div>
          <HotelSpaceGallery names={hotelSpaces.garden} locale={locale}
            heading={['Bahçeden kareler', 'Garden photos', 'Fotos vom Garten']} />
        </div>
      </section>
    </>
  );
}

export function GalleryPage({ locale }) {
  const photosFor = group => hotelPhotography.filter(photo => photo.group === group).map(photo => ({
    name: photo.name, label: local(photo.label, locale),
  }));
  const roomPhotos = rooms.flatMap(room => room.photos.map(name => ({ name, label: local(room.title, locale) })));
  const breakfastPhotos = photosFor('breakfast');
  const terrace = breakfastPhotos.findIndex(photo => photo.name === 'kahvalti-bahce-servisi');
  const [gardenBreakfast] = breakfastPhotos.splice(terrace, 1);
  breakfastPhotos.splice(1, 0, gardenBreakfast);
  const groups = [
    { key: 'view', heading: ['Kaş kıyısı ve Meis manzarası', 'The Kaş coast and views of Meis', 'Die Küste von Kaş und der Blick auf Meis'], photos: photosFor('view') },
    { key: 'hotel', heading: ['Dış cephe, bahçe ve lobi', 'Exterior, garden and lobby', 'Fassade, Garten und Lobby'], photos: photosFor('hotel') },
    { key: 'breakfast', heading: breakfast, photos: breakfastPhotos },
    { key: 'rooms', heading: titles.rooms, photos: roomPhotos },
  ];
  return <>
    <PageHeading title={local(titles.gallery, locale)} description={local(['Kaş kıyısının drone kareleri, Lale Hotel’in bahçesi, açık büfe kahvaltısı ve odaları.', 'Aerial views of the Kaş coast, plus photos of Lale Hotel’s garden, breakfast buffet and rooms.', 'Luftaufnahmen der Küste von Kaş sowie Fotos vom Garten, Frühstücksbuffet und den Zimmern des Lale Hotels.'], locale)} />
    <nav className="wrap gallery-jumps" aria-label={local(['Fotoğraf kategorileri', 'Photo categories', 'Fotokategorien'], locale)}>{groups.map(group => <a href={'#' + group.key} key={group.key}>{local(group.heading, locale)}<span>{group.photos.length}</span></a>)}</nav><div className="wrap section section-topless gallery-sections">
      {groups.map(group => <section className="gallery-section" id={group.key} data-gallery={group.key} key={group.key}>
        <h2>{local(group.heading, locale)}</h2>
        <PhotoGallery grid featured={group.key === 'breakfast'} locale={locale} label={local(group.heading, locale)} photos={group.photos} />
      </section>)}
    </div>
  </>;
}

function PostCard({ locale, post }) {
  return <article className="journal-card"><a className="card-photo" href={pathFor(locale, 'post', post)} aria-label={local(post.title, locale)}><Photo name={post.image} alt="" sizes="(min-width: 700px) 45vw, 94vw" /></a><p className="eyebrow">{local(post.category, locale)}</p><h2><Link locale={locale} page="post" item={post} className="title-link">{local(post.title, locale)}</Link></h2><p>{local(post.intro, locale)}</p></article>;
}

function GuideFigure({ name, locale, wide = false, priority = false }) {
  const label = local(guidePhotos[name].label, locale);
  return <figure className="guide-figure">
    <Photo name={name} alt={label} priority={priority} sizes={wide ? '(min-width: 1200px) 700px, (min-width: 760px) 57vw, 92vw' : '(min-width: 1200px) 540px, (min-width: 650px) 45vw, 92vw'} />
    <figcaption>{label}</figcaption>
  </figure>;
}

function GuideCredits({ locale, photos = Object.keys(guidePhotos) }) {
  return <details className="guide-credits">
    <summary>{local(['Fotoğraf kaynakları', 'Photo credits', 'Bildnachweise'], locale)}</summary>
    <ul>{photos.map(name => {
      const { author, source, license, licenseUrl } = guidePhotoCredits[name];
      return <li key={name}><a href={source}>{local(guidePhotos[name].label, locale)}</a> · {author} · <a href={licenseUrl}>{license}</a></li>;
    })}</ul>
    <p>{local(['Fotoğraflar web için kırpılıp boyutlandırıldı; aynı lisans koşulları geçerlidir.', 'Photos are cropped and resized for the web; the same licence terms apply.', 'Die Fotos wurden fürs Web zugeschnitten und skaliert; die jeweiligen Lizenzbedingungen gelten weiter.'], locale)}</p>
  </details>;
}

export function GuidePage({ locale }) {
  const coast = posts.find(post => post.id === 'coast');
  const kekova = posts.find(post => post.id === 'kekova');
  const more = local(['Rotayı okuyun', 'Read the route', 'Route lesen'], locale);
  function collection(index) {
    const item = guideCollections[index];
    return <section className="guide-chapter" aria-labelledby={item.id}>
      <p className="eyebrow">{local(item.kicker, locale)}</p>
      <h2 id={item.id}>{local(item.title, locale)}</h2>
      <p>{local(item.description, locale)}</p>
      <div className="guide-pair">{item.photos.map(name => <GuideFigure name={name} locale={locale} key={name} />)}</div>
    </section>;
  }
  return <>
    <PageHeading title={local(titles.guide, locale)} description={local(['Çarşı sokakları, çakıl koyları ve Likya’dan kalan izler. Kaş’ı keşfetmek için otelden başlayın.', 'Market lanes, pebble coves and traces of Lycia. Start your day in Kaş at the hotel.', 'Basargassen, Kiesbuchten und Spuren Lykiens. Entdecken Sie Kaş vom Hotel aus.'], locale)} />
    <div className="wrap section section-topless kas-editorial">
      <section className="guide-chapter" aria-labelledby="uzun-carsi">
        <p className="eyebrow">{local(['01 · Kaş merkez', '01 · Old town', '01 · Altstadt'], locale)}</p>
        <h2 id="uzun-carsi">{local(['Uzun Çarşı ve Aslanlı Mezar', 'Uzun Çarşı and the Lion’s Tomb', 'Uzun Çarşı und das Löwengrab'], locale)}</h2>
        <p>{local(['Limandan taş döşeli çarşıya çıkın. Dükkânların arasındaki yokuşun sonunda, aslan başlı Likya lahdi karşınıza çıkar.', 'Walk up from the harbour into the stone-paved bazaar. At the top of the lane, a Lycian sarcophagus with lion heads stands among the shops.', 'Gehen Sie vom Hafen hinauf in den gepflasterten Basar. Oben in der Gasse steht zwischen den Läden ein lykischer Sarkophag mit Löwenköpfen.'], locale)}</p>
        <div className="guide-pair guide-pair-feature">
          <GuideFigure name="rehber-uzun-carsi" locale={locale} wide priority />
          <GuideFigure name="rehber-aslanli-mezar" locale={locale} />
        </div>
        <Link locale={locale} page="post" item={coast}>{more}</Link>
      </section>
      {collection(0)}
      <section className="guide-chapter guide-split" aria-labelledby="kekova">
        <GuideFigure name={kekova.image} locale={locale} wide />
        <div>
          <p className="eyebrow">{local(['03 · Tekne rotası', '03 · By boat', '03 · Mit dem Boot'], locale)}</p>
          <h2 id="kekova">{local(['Kekova ve Kaleköy', 'Kekova and Kaleköy', 'Kekova und Kaleköy'], locale)}</h2>
          <p>{local(['Batık kenti tekneden izleyin. Kaleköy’de mola veren bir rota seçerseniz Simena Kalesi’ne çıkan sokakları da gezebilirsiniz.', 'See the sunken ruins from the boat. If your trip stops at Kaleköy, you can also explore the lanes leading up to Simena Castle.', 'Vom Boot aus sehen Sie die versunkenen Ruinen. Bei einem Halt in Kaleköy können Sie auch die Gassen hinauf zur Burg von Simena erkunden.'], locale)}</p>
          <Link locale={locale} page="post" item={kekova}>{more}</Link>
        </div>
      </section>
      {collection(1)}
      <section className="guide-chapter guide-split guide-canyon" aria-labelledby="saklikent">
        <GuideFigure name="rehber-saklikent" locale={locale} wide />
        <div>
          <p className="eyebrow">{local(['05 · Doğa', '05 · Nature', '05 · Natur'], locale)}</p>
          <h2 id="saklikent">{local(['Saklıkent Kanyonu', 'Saklıkent Canyon', 'Saklıkent-Schlucht'], locale)}</h2>
          <p>{local(['Kanyonun yüksek kaya duvarları arasında kıyıdan bambaşka bir manzara var. Yola çıkmadan önce ziyaret koşullarını kontrol edin.', 'Between the tall canyon walls, the landscape is quite different from the coast. Check visiting conditions before you set out.', 'Zwischen den hohen Felswänden sieht die Landschaft ganz anders aus als an der Küste. Prüfen Sie vor dem Ausflug die Besuchsbedingungen.'], locale)}</p>
        </div>
      </section>
      <section className="guide-chapter guide-extras" aria-labelledby="more-kas">
        <h2 id="more-kas">{local(['Kaş’ta daha fazlası', 'More ways to explore Kaş', 'Kaş weiter entdecken'], locale)}</h2>
        <div>{activities.filter(activity => !activity.post).map(activity => <article key={activity.image}>
          <Photo name={activity.image} alt="" sizes="(min-width: 800px) 27vw, 92vw" />
          <h3>{local(activity.title, locale)}</h3><p>{local(activity.description, locale)}</p>
        </article>)}</div>
        <Link locale={locale} page="blog" />
      </section>
      <GuideCredits locale={locale} />
    </div>
  </>;
}

export function BlogPage({ locale }) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState(null);
  const visible = posts.filter(post => (!category || post.category[0] === category) && [local(post.title, locale), local(post.intro, locale), local(post.category, locale)].join(' ').toLocaleLowerCase(locale).includes(query.trim().toLocaleLowerCase(locale)));
  return <><PageHeading title={local(titles.blog, locale)} description={local(['Kaş günleriniz için rotalar, küçük keşifler ve kıyıdan notlar.', 'Routes, small discoveries and coastal notes for your days in Kaş.', 'Routen, kleine Entdeckungen und Küstennotizen für Ihre Tage in Kaş.'], locale)} /><section className="wrap section section-topless"><div className="journal-toolbar">
    <label className="journal-search"><Search size={18} aria-hidden="true" /><span className="sr-only">{local(['Yazı ara', 'Search articles', 'Beiträge suchen'], locale)}</span><input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder={local(['Yazı ara', 'Search articles', 'Beiträge suchen'], locale)} /></label>
    <button type="button" className="choice" aria-pressed={!category} onClick={() => setCategory(null)}>{local(['Tümü', 'All', 'Alle'], locale)}</button>
    {posts.map(post => <button type="button" className="choice" aria-pressed={category === post.category[0]} onClick={() => setCategory(post.category[0])} key={post.id}>{local(post.category, locale)}</button>)}
  </div><div className="journal-grid">{visible.map(post => <PostCard post={post} locale={locale} key={post.id} />)}</div>{!visible.length && <div className="empty-results" role="status"><h2>{local(['Bir başka keşfe ne dersiniz?', 'Try another discovery.', 'Lust auf eine andere Entdeckung?'], locale)}</h2><p>{local(['Bu aramaya uygun yazı bulunamadı. Filtreleri temizleyip tüm yazılara göz atabilirsiniz.', 'No articles match your search. Clear the filters to see all stories.', 'Keine Beiträge passen zu Ihrer Suche. Setzen Sie die Filter zurück, um alle Beiträge zu sehen.'], locale)}</p><button className="button button-outline" onClick={() => {setQuery(''); setCategory(null);}}>{local(['Tüm yazıları göster', 'Show all articles', 'Alle Beiträge anzeigen'], locale)}</button></div>}</section></>;
}

export function PostPage({ locale, item }) {
  return <article><PageHeading title={local(item.title, locale)} description={local(item.intro, locale)}><Link locale={locale} page="blog" /></PageHeading><div className="wrap"><Photo name={item.image} alt={local(guidePhotos[item.image]?.label ?? item.title, locale)} priority className="article-photo" /></div><div className="prose section">{item.body.map((paragraph, index) => <p key={index}>{local(paragraph, locale)}</p>)}<Link locale={locale} page="guide" />{guidePhotos[item.image] && <GuideCredits locale={locale} photos={[item.image]} />}</div></article>;
}

export function ContactPage({ locale }) {
  const [draft, setDraft] = useState(null);
  function sendMail(event) {
    event.preventDefault();
    track('contact_submit', { contact_method: 'form' });
    const data = new FormData(event.currentTarget);
    setDraft({
      name: String(data.get('name') ?? '').trim(),
      email: String(data.get('email') ?? '').trim(),
      message: String(data.get('message') ?? '').trim(),
    });
  }
  return <><PageHeading title={local(titles.contact, locale)} description={local(['Yol tarifi, oda seçimi veya konaklamanızla ilgili sorularınız için buradayız.', 'Directions, room choices or questions about your stay. We are here to help.', 'Anreise, Zimmerwahl oder Fragen zu Ihrem Aufenthalt. Wir helfen Ihnen gerne.'], locale)} /><section className="wrap section section-topless contact-grid">
    <div className="contact-facts">
      <h2>{hotel.name}</h2>
      <p><MapPin aria-hidden="true" size={18} /> {hotel.address}</p>
      <p><Phone aria-hidden="true" size={18} /> <a href={'tel:' + hotel.tel}>{hotel.phone}</a></p>
      <p><Mail aria-hidden="true" size={18} /> <a href={'mailto:' + hotel.email}>{hotel.email}</a></p>
      <p>{local(parkingNote, locale)}</p>
      <HotelProfileLinks locale={locale} directions />
    </div>
    <form className="surface-form" onSubmit={sendMail} onChange={() => draft && setDraft(null)}>
      <h2>{local(['Bize Yazın', 'Send us a message', 'Schreiben Sie uns'], locale)}</h2>
      <label>{local(['Ad soyad', 'Full name', 'Vollständiger Name'], locale)}<input name="name" autoComplete="name" required maxLength="100" /></label>
      <label>{local(['E-posta', 'Email', 'E-Mail'], locale)}<input name="email" type="email" autoComplete="email" required maxLength="150" /></label>
      <label>{local(['Mesaj', 'Message', 'Nachricht'], locale)}<textarea name="message" rows="5" required maxLength="1500" /></label>
      <button className="button" type="submit">{local(['Mesaj Gönder', 'Send Message', 'Nachricht senden'], locale)}</button>
      {draft && (
        <div role="status">
          <p className="small">{local(['Mesajınız hazırlandı. Doğrudan iletmek için aşağıdaki kanallardan birini seçebilirsiniz:', 'Your message is ready. Choose a channel below to send it directly:', 'Ihre Nachricht ist bereit. Wählen Sie unten einen Kanal zum direkten Senden:'], locale)}</p>
          <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
            <a className="text-link small" href={hotel.whatsapp + '?text=' + encodeURIComponent(draft.message + '\n\n' + draft.name + ' (' + draft.email + ')')} target="_blank" rel="noreferrer">WhatsApp</a>
            <a className="text-link small" href={'mailto:' + hotel.email + '?subject=' + encodeURIComponent('Lale Hotel Kaş — ' + draft.name) + '&body=' + encodeURIComponent(draft.message + '\n\n' + draft.name + '\n' + draft.email)}>{local(['E-posta uygulaması', 'Email app', 'E-Mail-App'], locale)}</a>
          </div>
        </div>
      )}
    </form>
  </section><HotelMap locale={locale} /><GuestReviewsPrompt locale={locale} /></>;
}

const policies = {
  privacy: ['Rezervasyon talebi sayfası ad, e-posta, telefon veya ödeme bilgisi istemez. WhatsApp bağlantısını açtığınızda seçtiğiniz tarihler, misafir sayısı ve oda tercihleri bir mesaj taslağına eklenir. Otel, taslağı yalnızca siz gönderirseniz alır. WhatsApp kullanımı kendi gizlilik koşullarına tabidir. İletişim formu ise e-posta uygulamanızda bir taslak hazırlar.', 'The reservation inquiry page does not ask for your name, email address, phone number or payment details. Opening the WhatsApp link adds your selected dates, guest count and room preferences to a message draft. The hotel receives it only if you send it. WhatsApp is subject to its own privacy terms. The contact form prepares a draft in your email app.', 'Die Buchungsanfrage auf dieser Website fragt weder Namen noch E-Mail-Adresse, Telefonnummer oder Zahlungsdaten ab. Der WhatsApp-Link erstellt einen Nachrichtenentwurf mit Reisedaten, Gästezahl und Zimmerwünschen. Das Hotel erhält ihn erst, wenn Sie ihn absenden. Für WhatsApp gelten eigene Datenschutzbedingungen. Das Kontaktformular erstellt einen Entwurf in Ihrem E-Mail-Programm.'],
  cookies: ['Seçtiğiniz tarihler, oda ve misafir sayıları bu sekmenin oturum depolamasında tutulur.', 'Selected dates, room and guest counts are retained in this tab’s session storage.', 'Gewählte Reisedaten, Zimmer und Gästezahlen werden im Sitzungsspeicher dieses Tabs gehalten.'],
  kvkk: ['Otelin kişisel veri süreçleri ve başvuru kanalları hakkında bilgi almak için aşağıdaki adrese yazabilirsiniz.', 'For details about the hotel’s handling of personal data and how to exercise your rights, use the email address below.', 'Fragen zur Datenverarbeitung des Hotels und zu Ihren Rechten können Sie per E-Mail stellen.'],
  cancellation: ['Ön ödeme, iptal ve iade koşullarını rezervasyonu onaylamadan önce otelimizden öğrenebilirsiniz. WhatsApp üzerinden talep göndermek rezervasyonu kesinleştirmez.', 'Ask the hotel about prepayment, cancellation and refund terms before confirming a reservation. Sending an inquiry via WhatsApp does not confirm a booking.', 'Bitte erfragen Sie Vorauszahlungs-, Storno- und Erstattungsbedingungen vor der Buchungsbestätigung beim Hotel. Eine WhatsApp-Anfrage ist keine Buchungsbestätigung.'],
};

export function PolicyPage({ locale, page }) {
  return <><PageHeading title={local(titles[page], locale)} /><div className="prose section section-topless"><p>{local(page === 'cookies' && analyticsId ? [
    'Rezervasyon seçimleri bu sekmede tutulur. Site kullanımını ölçen isteğe bağlı analiz çerezlerini aşağıdaki tercihlerden açıp kapatabilirsiniz.',
    'Booking selections are kept in this tab. You can enable or disable optional analytics cookies in the preferences below.',
    'Buchungsauswahlen bleiben in diesem Tab gespeichert. Optionale Analyse-Cookies können Sie unten aktivieren oder deaktivieren.',
  ] : policies[page], locale)}</p><a className="text-link" href={'mailto:' + hotel.email}>{hotel.email}</a></div></>;
}
