(() => {
  'use strict';

  const body = document.body;
  const button = document.getElementById('graph-fullscreen');
  const detail = document.getElementById('detail');
  const closeBtn = document.getElementById('detail-close');
  const scrim = document.getElementById('sheet-scrim');
  const nodes = document.getElementById('nodes');
  const stage = document.getElementById('stage');

  if (!button || !detail || !stage) return;

  let fullscreen = false;
  const detailHome = document.createComment('detail original position');
  detail.parentNode.insertBefore(detailHome, detail);

  function closePopup() {
    detail.classList.remove('open', 'full', 'dragging');
    closeBtn.classList.remove('full', 'dragging');
    closeBtn.hidden = true;
    scrim.classList.remove('on', 'dragging');
    scrim.style.opacity = '0';
  }

  function setFullscreen(on) {
    fullscreen = on;
    if (!on) {
      closePopup();
      detailHome.parentNode.insertBefore(detail, detailHome.nextSibling);
    } else {
      body.appendChild(detail);
    }
    body.classList.toggle('graph-fullscreen', on);

    button.setAttribute('aria-pressed', String(on));
    button.setAttribute('aria-label', on ? '전체화면 종료' : '진화 트리 전체화면');
    button.title = on ? '전체화면 종료' : '전체화면';
    button.textContent = on ? '✕' : '⛶';
  }

  button.addEventListener('click', (e) => {
    e.stopPropagation();
    setFullscreen(!fullscreen);
  });

  nodes.addEventListener('click', (e) => {
    if (!fullscreen || !e.target.closest('.node')) return;

    // 기존 select()가 상세정보를 갱신한 뒤 팝업으로 표시
    setTimeout(() => {
      if (!fullscreen) return;
      detail.classList.add('open');
        detail.classList.remove('full', 'dragging');
        detail.scrollTop = 0;
      closeBtn.hidden = false;
      scrim.classList.remove('on', 'dragging');
        scrim.style.opacity = '0';
    }, 0);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !fullscreen) return;
    e.preventDefault();

    if (detail.classList.contains('open')) closePopup();
    else setFullscreen(false);
  });

  document.addEventListener('click', (e) => {
    if (!fullscreen) return;
    if (e.target === scrim || e.target === closeBtn) {
      closePopup();
    }
  });
})();
