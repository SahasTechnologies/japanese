// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { quiz } from '../src/utils/quiz.js';

const QS = [
  { q: 'Question one', options: ['A', 'B', 'C'], a: 0 },
  { q: 'Question two', options: ['A', 'B', 'C'], a: 1 },
];

let host;

beforeEach(() => {
  vi.useFakeTimers();
  host = document.createElement('div');
  document.body.appendChild(host);
});

afterEach(() => {
  vi.useRealTimers();
  document.body.innerHTML = '';
});

describe('quiz timer', () => {
  it('shows the full time and counts down each second', () => {
    quiz(host, QS, { time: 60 });
    expect(host.querySelector('#tm').textContent).toContain('1:00');
    vi.advanceTimersByTime(1000);
    expect(host.querySelector('#tm').textContent).toContain('0:59');
  });

  it('finishes with the score when the time runs out', () => {
    const onDone = vi.fn();
    quiz(host, QS, { time: 3, onDone });
    vi.advanceTimersByTime(3000);
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(onDone).toHaveBeenCalledWith(0, 2);
    expect(host.querySelector('.qz-end')).not.toBeNull();
  });

  it('stops and records nothing when the quiz is left before time runs out', () => {
    const onDone = vi.fn();
    quiz(host, QS, { time: 3, onDone });
    host.remove(); // user navigated away
    vi.advanceTimersByTime(10000);
    expect(onDone).not.toHaveBeenCalled();
  });

  it('does not fire a second finish after answering every question', () => {
    const onDone = vi.fn();
    quiz(host, QS, { time: 100, onDone });

    host.querySelector('#qopts').children[0].click();
    vi.advanceTimersByTime(1100);
    host.querySelector('#qopts').children[0].click();
    vi.advanceTimersByTime(1100);

    expect(onDone).toHaveBeenCalledTimes(1);
    expect(onDone.mock.calls[0][1]).toBe(2);

    vi.advanceTimersByTime(200000);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('restarts the countdown from the full time on "Try again"', () => {
    quiz(host, QS, { time: 5 });
    vi.advanceTimersByTime(5000); // time runs out and the quiz finishes
    host.querySelector('#ag-btn').click();
    expect(host.querySelector('#tm').textContent).toContain('0:05');
  });
});
