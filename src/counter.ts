let lastEl: HTMLElement | null = null;
let disposeFn: (() => void) | null = null;

export function mount(el: HTMLElement) {
  lastEl = el;
  let count = 0;
  const root = document.createElement('div');

  function render() {
    root.innerHTML = `
      <button id="btn">count is ${count}</button>
      <p>src/counter.ts를 수정 후 저장해보세요. 이 모듈만 교체됩니다 (HMR).</p>
    `;
    const btn = root.querySelector<HTMLButtonElement>('#btn')!;
    btn.addEventListener('click', () => {
      count++;
      render();
    });
  }

  render();
  el.innerHTML = '';
  el.appendChild(root);

  disposeFn = () => {
    root.remove();
  };

  return disposeFn;
}

if (import.meta.hot) {
  import.meta.hot.accept((mod: any) => {
    try {
      disposeFn?.();
    } catch {}
    if (lastEl) {
      disposeFn = mod.mount(lastEl);
    }
  });

  import.meta.hot.dispose(() => {
    try {
      disposeFn?.();
    } catch {}
  });
}
