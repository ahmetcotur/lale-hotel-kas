import { useEffect } from 'react';

export function useHotelMotion(root, page) {
  useEffect(() => {
    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
    let canceled = false;
    let media;

    async function enhance() {
      if (motionPreference.matches || media) return;
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([import('gsap'), import('gsap/ScrollTrigger')]);
      if (canceled || motionPreference.matches || media) return;
      gsap.registerPlugin(ScrollTrigger);
      ScrollTrigger.config({ ignoreMobileResize: true });
      media = gsap.matchMedia();
      media.add('(prefers-reduced-motion: no-preference)', context => {
        const element = root.current;
        if (!element) return;
        const cleanups = [];

        const progress = element.querySelector('.reading-progress');
        if (progress) {
          gsap.fromTo(progress, { scaleX: 0 }, {
            scaleX: 1,
            ease: 'none',
            scrollTrigger: { trigger: element, start: 'top top', end: 'bottom bottom', scrub: true },
          });
        }

        if (page === 'home') {
          const hero = element.querySelector('.hero');
          const heroMedia = hero?.querySelector('.hero-slides') ?? hero?.querySelector('.hero-image img');
          const heroCopy = hero?.querySelector('.hero-copy');
          if (heroMedia) {
            gsap.fromTo(heroMedia, { scale: 1.04, yPercent: 0 }, {
              scale: 1.18,
              yPercent: 7,
              ease: 'none',
              scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true },
            });
          }
          if (heroCopy) {
            gsap.to(heroCopy, {
              y: -30,
              ease: 'none',
              scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true },
            });
          }

          // Share the same scroll engine as the hero and rooms, including Safari
          // versions that do not implement native CSS scroll timelines.
          element.querySelectorAll('.garden-transition, .home-hotel, .home-breakfast, .home-spaces, .home-guide').forEach(section => {
            const compact = () => window.innerWidth <= 760;
            gsap.fromTo(section, {
              '--garden-y': () => (compact() ? '-9px' : '-13px'),
            }, {
              '--garden-y': () => (compact() ? '13px' : '21px'),
              ease: 'none',
              scrollTrigger: { trigger: section, start: 'top 96%', end: 'center 35%', scrub: true, invalidateOnRefresh: true },
            });
          });

          const watermark = element.querySelector('[data-scroll-watermark]');
          const watermarkTrack = watermark?.querySelector('[data-watermark-track]');
          if (watermark && watermarkTrack) {
            gsap.fromTo(watermarkTrack, { xPercent: -2 }, {
              xPercent: () => (window.innerWidth < 900 ? -34 : -24),
              ease: 'none',
              scrollTrigger: { trigger: watermark, start: 'top bottom', end: 'bottom top', scrub: true, invalidateOnRefresh: true },
            });
          }

          const scene = element.querySelector('[data-day-scene]');
          if (scene) {
            const daySteps = scene.querySelector('.day-steps');
            const frame1 = scene.querySelector('[data-day-frame="1"]');
            const frame2 = scene.querySelector('[data-day-frame="2"]');
            const bar = scene.querySelector('[data-day-bar]');
            const steps = [...scene.querySelectorAll('[data-day-step]')];
            if (daySteps && frame1 && frame2) {
              scene.dataset.scrollReady = 'true';
              cleanups.push(() => {
                delete scene.dataset.scrollReady;
                bar?.style.removeProperty('transform');
                steps.forEach(step => step.removeAttribute('data-active'));
              });
              const tl = gsap.timeline({
                scrollTrigger: {
                  trigger: daySteps,
                  start: () => (window.innerWidth < 900 ? 'top 62%' : 'top 40%'),
                  end: () => (window.innerWidth < 900 ? 'bottom 78%' : 'bottom 72%'),
                  scrub: true,
                  invalidateOnRefresh: true,
                  onUpdate(self) {
                    const p = self.progress;
                    bar?.style.setProperty('transform', 'scaleX(' + (0.15 + p * 0.85).toFixed(3) + ')');
                    const idx = p < 0.34 ? 0 : p < 0.68 ? 1 : 2;
                    steps.forEach((stepEl, i) => {
                      if (i === idx) stepEl.setAttribute('data-active', 'true');
                      else stepEl.removeAttribute('data-active');
                    });
                  },
                },
              });
              tl.fromTo(frame1, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.4, ease: 'none' }, 0);
              const img1 = frame1.querySelector('img');
              if (img1) tl.fromTo(img1, { scale: 1.08 }, { scale: 1, duration: 0.4, ease: 'none' }, 0);
              tl.fromTo(frame2, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.4, ease: 'none' }, 0.45);
              const img2 = frame2.querySelector('img');
              if (img2) tl.fromTo(img2, { scale: 1.08 }, { scale: 1, duration: 0.4, ease: 'none' }, 0.45);
            }
          }

          const runway = element.querySelector('[data-rooms-runway]');
          const sticky = runway?.querySelector('.home-rooms-sticky');
          const rail = runway?.querySelector('.room-rail');
          const track = runway?.querySelector('[data-rooms-track]');
          const bar = runway?.querySelector('[data-rooms-bar]');
          const counter = runway?.querySelector('[data-rooms-counter]');
          if (runway && rail && track) {
            runway.dataset.scrollActive = 'true';
            const cards = [...track.querySelectorAll('[data-room-card]')];
            const totalLabel = String(cards.length).padStart(2, '0');
            const lastCard = cards[cards.length - 1];
            let lastTravel = -1;
            let lastActive = 1;
            const getStickyTop = () => Math.round(parseFloat(sticky ? getComputedStyle(sticky).top : '') || 72);
            const measureRooms = () => {
              const contentWidth = lastCard ? lastCard.offsetLeft + lastCard.offsetWidth : 0;
              const distance = Math.max(0, contentWidth - rail.clientWidth);
              const ratio = window.innerWidth < 900 ? 0.68 : 0.92;
              const travel = Math.round(distance * ratio);
              if (travel !== lastTravel) {
                lastTravel = travel;
                runway.style.setProperty('--rooms-travel', travel + 'px');
              }
              return distance;
            };
            measureRooms();
            ScrollTrigger.addEventListener('refreshInit', measureRooms);

            const roomsTween = gsap.to(track, {
              x: () => -measureRooms(),
              ease: 'none',
              scrollTrigger: {
                trigger: runway,
                start: () => 'top ' + getStickyTop() + 'px',
                end: 'bottom bottom',
                scrub: true,
                invalidateOnRefresh: true,
                onUpdate(self) {
                  const p = self.progress;
                  bar?.style.setProperty('transform', 'scaleX(' + (0.11 + p * 0.89).toFixed(3) + ')');
                  if (counter) {
                    const active = Math.min(cards.length, Math.max(1, Math.round(p * (cards.length - 1)) + 1));
                    if (active !== lastActive) {
                      lastActive = active;
                      counter.textContent = String(active).padStart(2, '0') + ' / ' + totalLabel;
                    }
                  }
                },
              },
            });

            const syncKeyboardFocus = event => {
              if (!event.target?.matches?.(':focus-visible')) return;
              const focusedCard = event.target.closest('[data-room-card]');
              const idx = cards.indexOf(focusedCard);
              const st = roomsTween.scrollTrigger;
              if (idx < 0 || !st || cards.length <= 1) return;
              const targetProgress = idx / (cards.length - 1);
              const y = st.start + (st.end - st.start) * targetProgress;
              window.scrollTo({ top: y, behavior: 'instant' });
            };
            track.addEventListener('focusin', syncKeyboardFocus);

            cleanups.push(() => {
              ScrollTrigger.removeEventListener('refreshInit', measureRooms);
              track.removeEventListener('focusin', syncKeyboardFocus);
              delete runway.dataset.scrollActive;
              runway.style.removeProperty('--rooms-travel');
            });
          }

          const breakfastTriptych = element.querySelector('.breakfast-photos');
          if (breakfastTriptych) {
            gsap.fromTo(breakfastTriptych, { clipPath: 'inset(10% 0% 0% 0%)' }, {
              clipPath: 'inset(0% 0% 0% 0%)',
              ease: 'none',
              scrollTrigger: { trigger: breakfastTriptych, start: 'top 92%', end: 'top 50%', scrub: true },
            });
            breakfastTriptych.querySelectorAll('picture img').forEach((img, index) => {
              const startY = index % 2 === 0 ? -5 : 5;
              gsap.fromTo(img, { scale: 1.1, yPercent: startY }, {
                scale: 1.1,
                yPercent: -startY,
                ease: 'none',
                scrollTrigger: { trigger: '.home-breakfast', start: 'top bottom', end: 'bottom top', scrub: true },
              });
            });
          }

          const seascape = element.querySelector('.story-seascape');
          const seascapeImg = seascape?.querySelector('img');
          const seascapeWrap = seascape?.querySelector(':scope > .wrap');
          if (seascape) {
            gsap.fromTo(seascape, { clipPath: 'inset(0% 4% 0% 4% round 28px)' }, {
              clipPath: 'inset(0% 0% 0% 0% round 0px)',
              ease: 'none',
              scrollTrigger: { trigger: seascape, start: 'top 88%', end: 'top 28%', scrub: true },
            });
          }
          if (seascape && seascapeImg) {
            gsap.fromTo(seascapeImg, { scale: 1.2, yPercent: -6 }, {
              scale: 1.05,
              yPercent: 6,
              ease: 'none',
              scrollTrigger: { trigger: seascape, start: 'top bottom', end: 'bottom top', scrub: true },
            });
          }
          if (seascape && seascapeWrap) {
            gsap.fromTo(seascapeWrap, { y: 26 }, {
              y: 0,
              ease: 'none',
              scrollTrigger: { trigger: seascape, start: 'top 85%', end: 'top 40%', scrub: true },
            });
          }

          media.add('(min-width: 900px) and (prefers-reduced-motion: no-preference)', () => {
            const spaceSpeeds = [
              [30, -28],
              [62, -54],
              [22, -36],
            ];
            element.querySelectorAll('.home-hotel-photos .photo-figure').forEach((photo, index) => {
              const [fromY, toY] = spaceSpeeds[index % spaceSpeeds.length];
              gsap.fromTo(photo, { y: fromY }, {
                y: toY,
                ease: 'none',
                scrollTrigger: { trigger: photo, start: 'top bottom', end: 'bottom top', scrub: true },
              });
              const inner = photo.querySelector('img');
              if (inner) {
                gsap.fromTo(inner, { scale: 1.12 }, {
                  scale: 1,
                  ease: 'none',
                  scrollTrigger: { trigger: photo, start: 'top bottom', end: 'bottom top', scrub: true },
                });
              }
            });
          });

          media.add('(max-width: 899px) and (prefers-reduced-motion: no-preference)', () => {
            element.querySelectorAll('.home-hotel-photos .photo-figure').forEach(photo => {
              const frame = photo.querySelector('.editorial-photo');
              const inner = photo.querySelector('img');
              if (frame) {
                gsap.fromTo(frame, { clipPath: 'inset(10% 0% 0% 0%)' }, {
                  clipPath: 'inset(0% 0% 0% 0%)',
                  ease: 'none',
                  scrollTrigger: { trigger: frame, start: 'top 92%', end: 'top 52%', scrub: true },
                });
              }
              if (inner) {
                gsap.fromTo(inner, { scale: 1.14, yPercent: -4 }, {
                  scale: 1.02,
                  yPercent: 4,
                  ease: 'none',
                  scrollTrigger: { trigger: photo, start: 'top bottom', end: 'bottom top', scrub: true },
                });
              }
            });
          });

          const dayNight = element.querySelector('[data-hotel-day-night]');
          if (dayNight) {
            const applyNight = (progress, lo, hi) => {
              if (dayNight.dataset.manual) {
                const startY = Number(dayNight.dataset.manualY || 0);
                if (Math.abs(window.scrollY - startY) <= 35) return;
                delete dayNight.dataset.manual;
                delete dayNight.dataset.manualY;
              }
              let night = 0;
              if (progress >= hi) night = 1;
              else if (progress > lo) {
                const t = (progress - lo) / (hi - lo);
                night = t * t * (3 - 2 * t);
              }
              dayNight.style.setProperty('--hotel-night', night.toFixed(3));
              const nextPhase = night >= 0.5 ? 'night' : 'day';
              if (dayNight.dataset.phase !== nextPhase) {
                dayNight.dataset.phase = nextPhase;
                window.dispatchEvent(new CustomEvent('lale-hotel-phase', { detail: nextPhase }));
              }
            };

            media.add('(min-width: 851px) and (prefers-reduced-motion: no-preference)', () => {
              ScrollTrigger.create({
                trigger: '.home-hotel-stage',
                start: 'top 20%',
                end: 'bottom 90%',
                scrub: true,
                onUpdate: self => applyNight(self.progress, 0.24, 0.76),
              });
            });

            media.add('(max-width: 850px) and (prefers-reduced-motion: no-preference)', () => {
              ScrollTrigger.create({
                trigger: dayNight,
                start: 'top 72%',
                end: 'top 22%',
                scrub: true,
                onUpdate: self => applyNight(self.progress, 0.22, 0.78),
              });
            });
          } else {
            const storyPhoto = element.querySelector('.home-story .editorial-photo');
            if (storyPhoto) {
              gsap.fromTo(storyPhoto, { clipPath: 'inset(14% 0% 0% 0%)' }, {
                clipPath: 'inset(0% 0% 0% 0%)',
                ease: 'none',
                scrollTrigger: { trigger: storyPhoto, start: 'top 92%', end: 'top 48%', scrub: true },
              });
              const storyImg = storyPhoto.querySelector('img');
              if (storyImg) {
                gsap.fromTo(storyImg, { scale: 1.12, yPercent: -5 }, {
                  scale: 1.02,
                  yPercent: 5,
                  ease: 'none',
                  scrollTrigger: { trigger: storyPhoto, start: 'top bottom', end: 'bottom top', scrub: true },
                });
              }
            }
          }

          const nearbyItems = element.querySelectorAll('.home-nearby li');
          if (nearbyItems.length) {
            gsap.fromTo(nearbyItems, { y: 22 }, {
              y: 0,
              stagger: 0.06,
              ease: 'none',
              scrollTrigger: { trigger: '.home-nearby', start: 'top 92%', end: 'top 58%', scrub: true },
            });
          }

          element.querySelectorAll('.home-guide .journal-card').forEach((card, index) => {
            gsap.fromTo(card, { y: 22 + index * 12 }, {
              y: 0,
              ease: 'none',
              scrollTrigger: { trigger: card, start: 'top 92%', end: 'top 58%', scrub: true },
            });
            const cardImg = card.querySelector('.card-photo img');
            if (cardImg) {
              gsap.fromTo(cardImg, { scale: 1.1 }, {
                scale: 1,
                ease: 'none',
                scrollTrigger: { trigger: card, start: 'top bottom', end: 'bottom top', scrub: true },
              });
            }
          });

          const reviewsWrap = element.querySelector('.google-reviews-wrap');
          if (reviewsWrap) {
            gsap.fromTo(reviewsWrap, { y: 20 }, {
              y: 0,
              ease: 'none',
              scrollTrigger: { trigger: reviewsWrap, start: 'top 92%', end: 'top 60%', scrub: true },
            });
          }

          const betweenUs = element.querySelector('.between-us');
          if (betweenUs) {
            gsap.fromTo(betweenUs, { y: 22 }, {
              y: 0,
              ease: 'none',
              scrollTrigger: { trigger: betweenUs, start: 'top 92%', end: 'top 62%', scrub: true },
            });
          }

          const locationStrip = element.querySelector('.location-strip');
          if (locationStrip) {
            gsap.fromTo(locationStrip, { borderTopColor: '#d9cfc4', y: 18 }, {
              borderTopColor: '#c91068',
              y: 0,
              ease: 'none',
              scrollTrigger: { trigger: locationStrip, start: 'top 92%', end: 'top 58%', scrub: true },
            });
          }

          element.querySelectorAll('.day-scene-header h2, .home-story h2, .home-rooms h2, .breakfast-copy h2, .home-spaces > h2, .home-guide h2').forEach(heading => {
            gsap.fromTo(heading, { y: 24 }, {
              y: 0,
              ease: 'none',
              scrollTrigger: { trigger: heading, start: 'top 90%', end: 'top 56%', scrub: true },
            });
          });
        }

        const seen = new WeakSet();
        context.add('revealNewContent', () => {
          if (page === 'home') return;
          const selector = '.page-intro h1, [data-room-grid] .room-card, .journal-card, .gallery-section h2, .activity';
          element.querySelectorAll(selector).forEach(target => {
            if (seen.has(target)) return;
            seen.add(target);
            gsap.fromTo(target, { y: 20 }, {
              y: 0,
              duration: 0.55,
              ease: 'power2.out',
              clearProps: 'transform',
              scrollTrigger: { trigger: target, start: 'top 90%', once: true },
            });
          });
        });
        context.revealNewContent();

        if (page !== 'home') {
          const compact = window.matchMedia('(max-width: 760px)').matches;
          element.querySelectorAll('.inner-page .editorial-photo, .article-photo, .activity > picture').forEach(frame => {
            const photo = frame.querySelector('img');
            if (!photo) return;
            gsap.fromTo(photo, { scale: compact ? 1.09 : 1.18 }, {
              scale: 1,
              ease: 'none',
              scrollTrigger: { trigger: frame, start: 'top bottom', end: 'bottom top', scrub: true },
            });
          });
          element.querySelectorAll('.journey-next').forEach(section => {
            gsap.fromTo(section, { borderTopColor: '#ded6cd' }, {
              borderTopColor: '#c91068',
              ease: 'none',
              scrollTrigger: { trigger: section, start: 'top 90%', end: 'top 55%', scrub: true },
            });
          });
        }

        let refreshFrame;
        let active = true;
        const scheduleRefresh = () => {
          cancelAnimationFrame(refreshFrame);
          refreshFrame = requestAnimationFrame(() => {
            if (canceled || !active) return;
            context.revealNewContent();
            ScrollTrigger.refresh();
          });
        };

        let observer;
        if (page !== 'home') {
          observer = new MutationObserver(scheduleRefresh);
          observer.observe(element, { childList: true, subtree: true });
        }

        document.fonts.ready.then(() => {
          if (!canceled && active && element.isConnected) {
            ScrollTrigger.refresh();
          }
        });

        return () => {
          active = false;
          observer?.disconnect();
          cancelAnimationFrame(refreshFrame);
          cleanups.forEach(fn => fn());
        };
      }, root);
    }

    const initialize = () => { enhance().catch(() => {}); };
    initialize();
    motionPreference.addEventListener('change', initialize);
    return () => {
      canceled = true;
      media?.revert();
      motionPreference.removeEventListener('change', initialize);
    };
  }, [root, page]);
}