/* A안 모션 공통 도구. 시안용이며 src/web에는 아직 넣지 않는다. */
/* global window, document, matchMedia, requestAnimationFrame, setTimeout, performance, getComputedStyle */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const WD = ['일', '월', '화', '수', '목', '금', '토'];

  const AM = {
    reduce,

    /** 하단 토스트 */
    toast(message, ms = 2400) {
      document.querySelectorAll('.toast').forEach((t) => t.remove());
      const t = document.createElement('div');
      t.className = 'toast';
      t.setAttribute('role', 'status');
      t.textContent = message;
      document.body.appendChild(t);
      requestAnimationFrame(() => requestAnimationFrame(() => t.classList.add('in')));
      setTimeout(() => {
        t.classList.remove('in');
        setTimeout(() => t.remove(), 320);
      }, ms);
    },

    /** 숫자가 from에서 to로 굴러간다 */
    roll(el, to, { from = 0, dur = 650, delay = 0 } = {}) {
      if (reduce || from === to) { el.textContent = String(to); return; }
      el.textContent = String(from);
      const t0 = performance.now() + delay;
      const step = (t) => {
        const p = Math.min(1, Math.max(0, (t - t0) / dur));
        const e = 1 - Math.pow(1 - p, 3);
        el.textContent = String(Math.round(from + (to - from) * e));
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    },

    /** 스텁이 절취선을 따라 찢겨 떨어진다(복제본이 날아가고 원본은 잠깐 뒤 다시 찍힌다) */
    tear(stub) {
      if (reduce) return;
      const r = stub.getBoundingClientRect();
      const cs = getComputedStyle(stub);
      const c = stub.cloneNode(true);
      Object.assign(c.style, {
        position: 'fixed', left: r.left + 'px', top: r.top + 'px',
        width: r.width + 'px', height: r.height + 'px', margin: '0', zIndex: '50',
        pointerEvents: 'none', background: cs.backgroundColor, borderLeft: '0',
      });
      const capSrc = stub.querySelector('.cap');
      const capDst = c.querySelector('.cap');
      if (capSrc && capDst) capDst.style.color = getComputedStyle(capSrc).color;
      c.classList.add('tear-fly');
      document.body.appendChild(c);
      stub.style.visibility = 'hidden';
      c.addEventListener('animationend', () => {
        c.remove();
        setTimeout(() => {
          stub.style.visibility = '';
          stub.classList.add('reprint');
          setTimeout(() => stub.classList.remove('reprint'), 480);
        }, 500);
      });
    },

    /** 가위 아이콘을 찰칵 */
    snip(el) {
      if (reduce || !el) return;
      el.classList.remove('snip');
      void el.getBoundingClientRect();
      el.classList.add('snip');
    },

    /** 날짜 유틸: 'YYYY-MM-DD' (UTC 기준 일 단위) */
    addDays(iso, n) {
      const [y, m, d] = iso.split('-').map(Number);
      return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
    },
    diffDays(a, b) {
      const f = (s) => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };
      return Math.round((f(b) - f(a)) / 86400000);
    },
    label(iso) {
      const [y, m, d] = iso.split('-').map(Number);
      const wd = WD[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
      return String(m).padStart(2, '0') + '/' + String(d).padStart(2, '0') + ' ' + wd;
    },
  };
  window.AM = AM;
})();
