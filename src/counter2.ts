let lastEl: HTMLElement | null = null;
let disposeFn: (() => void) | null = null;

export function mount(el: HTMLElement) {
  lastEl = el;
  let count = 0;
  const root = document.createElement('section');
  root.innerHTML = `
    <h2>Counter 2</h2>
    <button id="btn-2">count is ${count}</button>
    <p>이 영역은 counter2.ts만 갱신됩니다.</p>
  `;
  const button = root.querySelector<HTMLButtonElement>('#btn-2')!;
  button.addEventListener('click', () => {
    count++;
    button.textContent = `count is ${count}`;
  });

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
