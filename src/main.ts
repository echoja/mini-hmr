import { mount as mountCounter } from './counter.ts';
import { mount as mountCounter2 } from './counter2.ts';

const app = document.getElementById('app')!;
const app2 = document.getElementById('app2')!;

mountCounter(app);
mountCounter2(app2);
