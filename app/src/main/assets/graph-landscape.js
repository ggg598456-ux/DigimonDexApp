(() => {
  'use strict';

  const graph = document.getElementById('graph-view');
  const toolbar = document.querySelector('#graph-view .graph-toolbar');

  if (!graph || !toolbar) return;

  function updateLandscapeHeight() {
    const landscape = matchMedia(
      '(orientation: landscape) and (max-height: 520px) and (max-width: 960px)'
    ).matches;

    if (!landscape) {
      document.documentElement.style.removeProperty('--graph-top');
      return;
    }

    // 그래프 시작 위치에 툴바 높이를 더해 실제 남은 공간 계산
    const top = graph.getBoundingClientRect().top;
    document.documentElement.style.setProperty(
      '--graph-top',
      `${Math.max(0, Math.round(top))}px`
    );
  }

  addEventListener('resize', updateLandscapeHeight);
  addEventListener('orientationchange', updateLandscapeHeight);
  requestAnimationFrame(updateLandscapeHeight);
})();
