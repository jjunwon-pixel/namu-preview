/* Namu spa-web — booking + lead forms.
   Static pages, so "submit" completes locally: it validates, creates a booking
   reference, builds a ready-to-send message and wires the shop's Zalo / Kakao /
   email channels. Nothing is posted to a server. */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  function todayISO() {
    var d = new Date();
    var m = ('0' + (d.getMonth() + 1)).slice(-2);
    var day = ('0' + d.getDate()).slice(-2);
    return d.getFullYear() + '-' + m + '-' + day;
  }

  function code(prefix) {
    var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', out = '';
    for (var i = 0; i < 5; i++) out += chars.charAt(Math.floor(Math.random() * chars.length));
    return 'NAMU-' + prefix + '-' + out;
  }

  function vnd(n) { return window.Namu && window.Namu.vnd ? window.Namu.vnd(n) : n.toLocaleString('en-US') + '₫'; }

  function usdApprox(n) { return window.Namu && window.Namu.usd ? window.Namu.usd(n) : ''; }

  function markInvalid(field, bad) {
    if (!field) return;
    var box = field.closest ? field.closest('.field') : null;
    if (box) box.classList.toggle('invalid', bad);
    field.setAttribute('aria-invalid', bad ? 'true' : 'false');
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }).catch(function () { return fallbackCopy(text); });
    }
    return Promise.resolve(fallbackCopy(text));
  }
  function fallbackCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }

  /* Query-string prefill: lets a Namu card or an email link open the form
     already filled in (course, date, time, guests, room, pickup, notes). */
  function prefillFromQuery(form) {
    var q;
    try { q = new URLSearchParams(location.search); } catch (e) { return; }
    var keys = ['course', 'date', 'time', 'guests', 'room', 'pickup', 'notes'];
    keys.forEach(function (k) {
      var v = q.get(k);
      if (!v) return;
      var el = form.querySelector('[name="' + k + '"]');
      if (!el) return;
      if (el.tagName === 'SELECT') {
        el.value = v;
        if (el.value !== v) return;
      } else if (el.type === 'date') {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || v < todayISO()) return;
        el.value = v;
      } else {
        el.value = v;
      }
      el.dispatchEvent(new Event('change', { bubbles: true }));
    });
  }

  /* ------------------------------------------------------------------ *
   *  Shop booking form
   * ------------------------------------------------------------------ */
  function initBooking() {
    var form = $('#booking-form');
    if (!form) return;

    var shopEmail = form.getAttribute('data-shop-email') || '';
    var prefix = form.getAttribute('data-code-prefix') || 'DN';
    var isSample = form.getAttribute('data-sample') !== 'false';

    var dateEl = form.querySelector('[name="date"]');
    if (dateEl) dateEl.min = todayISO();

    // Deep link from a Namu recommendation card:
    //   ?course=oil60&date=2026-12-20&time=19:00&guests=2&room=couple&pickup=Hotel%20A
    prefillFromQuery(form);

    // course "choose" buttons in the price table
    $$('[data-pick-course]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var val = btn.getAttribute('data-pick-course');
        var sel = form.querySelector('[name="course"]');
        if (sel) {
          sel.value = val;
          if (sel.value !== val) {
            // fall back to matching by visible label
            var opts = $$('option', sel);
            for (var i = 0; i < opts.length; i++) {
              if (opts[i].getAttribute('value') === val) { sel.selectedIndex = i; break; }
            }
          }
          sel.dispatchEvent(new Event('change', { bubbles: true }));
        }
        form.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });

    var currentRef = null;
    var submitted = false;

    /* Paints the confirmation panel and the ready-to-send message from the
       form's current state, so a language switch re-localises it. */
    function paintBooking() {
      var opt = selectedOption();
      if (!opt || !opt.value) return;

      var nameEl = form.querySelector('[name="name"]');
      var dateEl2 = form.querySelector('[name="date"]');
      var timeEl = form.querySelector('[name="time"]');
      var contactEl = form.querySelector('[name="contact"]');
      var guestsEl = form.querySelector('[name="guests"]');
      var roomEl = form.querySelector('[name="room"]');
      var notesEl = form.querySelector('[name="notes"]');
      var channelEl = form.querySelector('[name="channel"]');
      var pickupEl = form.querySelector('[name="pickup"]');
      var lang = document.documentElement.lang || 'ko';

      var price = parseInt(opt.getAttribute('data-price') || '0', 10);
      var per = opt.getAttribute('data-per') || 'person';
      // drop the trailing price from the option label; the summary shows money elsewhere
      var optName = opt.textContent.trim().replace(/\s*·\s*[\d.,]+\s*₫\s*$/, '');
      var duration = opt.getAttribute('data-dur-' + lang) || '';
      var durHead = duration ? duration.split(' ')[0] : '';
      var showDur = duration && optName.indexOf(durHead) === -1;
      var people = guestsEl ? Math.max(1, parseInt(guestsEl.value || '1', 10)) : 1;
      var total = per === 'room' ? price : price * people;
      var roomTxt = roomEl && roomEl.selectedIndex > 0 ? roomEl.options[roomEl.selectedIndex].textContent.trim() : '';
      var chanTxt = channelEl && channelEl.selectedIndex > 0 ? channelEl.options[channelEl.selectedIndex].textContent.trim() : '';
      var pickupTxt = pickupEl ? pickupEl.value.trim() : '';
      var notesTxt = notesEl ? notesEl.value.trim() : '';
      var nameTxt = nameEl ? nameEl.value.trim() : '';
      var contactTxt = contactEl ? contactEl.value.trim() : '';
      var whenTxt = ((dateEl2 ? dateEl2.value : '') + ' ' + (timeEl ? timeEl.value : '')).trim();

      var set = function (sel, val) { var el = $(sel); if (el) el.textContent = val; };
      set('#bk-code', currentRef || '');
      set('#bks-name', nameTxt);
      set('#bks-course', optName + (showDur ? ' · ' + duration : ''));
      set('#bks-when', whenTxt);
      set('#bks-guests', '× ' + people + (roomTxt ? ' · ' + roomTxt : ''));
      set('#bks-contact', contactTxt + (chanTxt ? ' (' + chanTxt + ')' : ''));
      set('#bks-total', vnd(total) + (per === 'person' && people > 1 ? ' (' + vnd(price) + ' × ' + people + ')' : ''));

      var noteRow = $('#bk-note-row');
      if (notesTxt) {
        set('#bks-note', notesTxt);
        if (noteRow) noteRow.style.display = '';
      } else if (noteRow) {
        noteRow.style.display = 'none';
      }

      var pickupRow = $('#bk-pickup-row');
      if (pickupRow) {
        if (pickupTxt) { set('#bks-pickup', pickupTxt); pickupRow.style.display = ''; }
        else pickupRow.style.display = 'none';
      }

      var lines = [
        '[Namu booking] ' + (currentRef || ''),
        'Shop: ' + (form.getAttribute('data-shop-name') || ''),
        'Name: ' + nameTxt,
        'Course: ' + optName + (showDur ? ' (' + duration + ')' : ''),
        'Date/Time: ' + whenTxt,
        'Guests: ' + people + (roomTxt ? ' / ' + roomTxt : ''),
        pickupTxt ? 'Pickup hotel: ' + pickupTxt : null,
        'Contact: ' + contactTxt + (chanTxt ? ' / ' + chanTxt : ''),
        'Estimated: ' + vnd(total) + ' ' + usdApprox(total),
        notesTxt ? 'Note: ' + notesTxt : null
      ].filter(Boolean).join('\n');
      window.__namuLastMessage = lines;

      // email channel works for real (opens the guest's mail app)
      var mail = $('#bk-email');
      if (mail) {
        var subject = '[' + (currentRef || '') + '] ' + (form.getAttribute('data-shop-name') || 'Spa') + ' booking';
        mail.href = 'mailto:' + (shopEmail || '') + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(lines);
      }
    }

    // re-localise the confirmation panel when the guest changes language
    document.addEventListener('namu:lang', function () {
      if (submitted) paintBooking();
    });

    function selectedOption() {
      var sel = form.querySelector('[name="course"]');
      if (!sel || sel.selectedIndex < 0) return null;
      return sel.options[sel.selectedIndex];
    }

    form.addEventListener('submit', function (ev) {
      ev.preventDefault();

      var fields = {
        name: form.querySelector('[name="name"]'),
        contact: form.querySelector('[name="contact"]'),
        date: form.querySelector('[name="date"]'),
        time: form.querySelector('[name="time"]'),
        course: form.querySelector('[name="course"]')
      };
      var guests = form.querySelector('[name="guests"]');
      var room = form.querySelector('[name="room"]');
      var notes = form.querySelector('[name="notes"]');
      var channel = form.querySelector('[name="channel"]');
      var pickup = form.querySelector('[name="pickup"]');

      var ok = true;
      Object.keys(fields).forEach(function (k) {
        var el = fields[k];
        if (!el) return;
        var empty = !String(el.value || '').trim();
        if (k === 'course' && el.selectedIndex > 0 && !empty) empty = false;
        markInvalid(el, empty);
        if (empty) ok = false;
      });

      var phoneDigits = fields.contact ? String(fields.contact.value).replace(/[^\d]/g, '') : '';
      if (fields.contact && phoneDigits.length > 0 && phoneDigits.length < 7) {
        markInvalid(fields.contact, true);
        ok = false;
      }
      if (dateEl) {
        var dv = String(dateEl.value || '');
        var dateOk = /^\d{4}-\d{2}-\d{2}$/.test(dv) && dv >= todayISO() && !isNaN(Date.parse(dv + 'T00:00:00'));
        markInvalid(dateEl, !dateOk);
        if (!dateOk) ok = false;
      }
      if (!ok) {
        var firstBad = form.querySelector('.field.invalid input, .field.invalid select');
        if (firstBad) {
          firstBad.focus({ preventScroll: true });
          firstBad.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        return;
      }

      currentRef = code(prefix);
      submitted = true;
      paintBooking();

      var confirmBox = $('#bk-confirm');
      if (confirmBox) {
        confirmBox.classList.add('show');
        confirmBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      window.Namu.toast(isSample
        ? (document.documentElement.lang === 'ko' ? '예약 요청이 만들어졌습니다 — 샘플 페이지입니다.' : (document.documentElement.lang === 'vi' ? 'Đã tạo yêu cầu đặt lịch — trang mẫu.' : 'Booking request created — sample page.'))
        : 'Booking request created.');
    });

    var copyBtn = $('#bk-copy');
    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        copyText(window.__namuLastMessage || '').then(function (ok) {
          var ko = document.documentElement.lang === 'ko', vi = document.documentElement.lang === 'vi';
          window.Namu.toast(ok
            ? (ko ? '예약 내용이 복사되었습니다.' : vi ? 'Đã sao chép nội dung đặt lịch.' : 'Booking details copied.')
            : (ko ? '복사가 차단되었습니다. 내용을 직접 선택해 주세요.' : vi ? 'Không sao chép được.' : 'Copy blocked — please select the text manually.'));
        });
      });
    }

    var zaloBtn = $('#bk-zalo');
    if (zaloBtn) {
      zaloBtn.addEventListener('click', function () {
        copyText(window.__namuLastMessage || '');
        if (isSample) {
          var ko = document.documentElement.lang === 'ko', vi = document.documentElement.lang === 'vi';
          window.Namu.toast(ko ? '샘플: 실제 매장에서는 이 버튼이 매장 Zalo로 연결됩니다.' : vi ? 'Bản mẫu: nút này sẽ mở Zalo của spa.' : 'Sample: on a live shop this button opens the shop Zalo.');
        }
      });
    }

    var kakaoBtn = $('#bk-kakao');
    if (kakaoBtn) {
      kakaoBtn.addEventListener('click', function () {
        copyText(window.__namuLastMessage || '');
        if (isSample) {
          var ko = document.documentElement.lang === 'ko', vi = document.documentElement.lang === 'vi';
          window.Namu.toast(ko ? '샘플: 실제 매장에서는 카카오톡 채널로 연결됩니다.' : vi ? 'Bản mẫu: nút này sẽ mở kênh KakaoTalk của spa.' : 'Sample: on a live shop this opens the shop KakaoTalk channel.');
        }
      });
    }
  }

  /* ------------------------------------------------------------------ *
   *  Owner lead form (landing page)
   * ------------------------------------------------------------------ */
  function initLead() {
    var form = $('#lead-form');
    if (!form) return;

    var to = form.getAttribute('data-mail-to') || '';

    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var shop = form.querySelector('[name="shop"]');
      var city = form.querySelector('[name="city"]');
      var person = form.querySelector('[name="person"]');
      var contact = form.querySelector('[name="contact"]');
      var message = form.querySelector('[name="message"]');
      var wants = $$('input[name="want"]:checked', form).map(function (i) { return i.value; });

      var ok = true;
      [shop, person, contact].forEach(function (el) {
        var bad = !el || !String(el.value || '').trim();
        markInvalid(el, bad);
        if (bad) ok = false;
      });
      if (contact && String(contact.value).replace(/[^\d]/g, '').length > 0 && String(contact.value).trim().length < 5) {
        markInvalid(contact, true);
        ok = false;
      }
      if (!ok) {
        var firstBad = form.querySelector('.field.invalid input');
        if (firstBad) firstBad.focus({ preventScroll: true });
        return;
      }

      var ref = code('LEAD');
      var cityTxt = city && city.selectedIndex > 0 ? city.options[city.selectedIndex].textContent.trim() : '-';
      var body = [
        '[Namu spa-web] ' + ref,
        'Shop: ' + shop.value.trim(),
        'City: ' + cityTxt,
        'Contact person: ' + person.value.trim(),
        'Reach: ' + contact.value.trim(),
        'Interested in: ' + (wants.length ? wants.join(', ') : '-'),
        '',
        message && message.value.trim() ? message.value.trim() : '(no message)'
      ].join('\n');

      window.__namuLeadMessage = body;
      var mail = $('#lead-email');
      if (mail) {
        mail.href = 'mailto:' + to + '?subject=' + encodeURIComponent('[Namu] 예약 페이지 문의 — ' + shop.value.trim() + ' (' + ref + ')') + '&body=' + encodeURIComponent(body);
      }

      var set = function (sel, val) { var el = $(sel); if (el) el.textContent = val; };
      set('#lead-code', ref);
      set('#lead-shop', shop.value.trim());
      set('#lead-contact', contact.value.trim());

      var box = $('#lead-confirm');
      if (box) {
        box.classList.add('show');
        box.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      window.Namu.toast(document.documentElement.lang === 'ko' ? '문의 내용이 준비되었습니다. 이메일로 보내 주세요.' : document.documentElement.lang === 'vi' ? 'Nội dung đã sẵn sàng — hãy gửi bằng email.' : 'Your enquiry is ready — send it by email.');
    });

    var copyBtn = $('#lead-copy');
    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        copyText(window.__namuLeadMessage || '').then(function (ok) {
          var ko = document.documentElement.lang === 'ko', vi = document.documentElement.lang === 'vi';
          window.Namu.toast(ok ? (ko ? '문의 내용이 복사되었습니다.' : vi ? 'Đã sao chép.' : 'Copied.') : (ko ? '복사가 차단되었습니다.' : vi ? 'Không sao chép được.' : 'Copy blocked.'));
        });
      });
    }
  }

  /* currency switch on the price card */
  function initCurrency() {
    var sw = $('.cur-switch');
    if (!sw) return;
    var data = { usd: '$290', vnd: '7.500.000₫', krw: '400,000원' };
    var cur = { usd: '$', vnd: '₫', krw: '원' };
    $$('button', sw).forEach(function (b) {
      b.addEventListener('click', function () {
        var k = b.getAttribute('data-cur');
        $$('button', sw).forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        var big = $('#price-value'), bigCur = $('#price-cur');
        if (big && data[k]) {
          big.textContent = k === 'usd' ? '290' : k === 'vnd' ? '7.500.000' : '400,000';
        }
        if (bigCur && cur[k]) bigCur.textContent = cur[k];
      });
    });
  }

  function boot() {
    initBooking();
    initLead();
    initCurrency();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
