import { createElement as h, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { DefList, Field, FilterTabs, HeatStrip, Kpi, Ledger, LedgerRow, LevelBars, Meter, Num, Scoreboard, SectionHeader, StatusSpine, StatusTag } from '../src/components/ds';

const html = (n: ReactElement) => renderToStaticMarkup(n);

describe('ledger primitives', () => {
  it('LedgerRow: spine tone, rank, title, reason, tag, action', () => {
    const out = html(
      h(Ledger, {
        as: 'ol',
        'aria-label': 'needs',
        children: h(LedgerRow, { tone: 'stop', rank: 1, title: 'Sarai Kale Khan', why: 'Cold wave, 40 short', tag: h(StatusTag, { tone: 'stop', children: 'Now' }), action: h('a', { href: '#/needs/1' }, 'Open') }),
      }),
    );
    expect(out).toContain('<ol class="ledger" aria-label="needs">');
    expect(out).toContain('data-s="stop"');
    expect(out).toContain('has-rank');
    expect(out).toContain('<h3 class="lrow-title">Sarai Kale Khan</h3>');
    expect(out).toContain('lrow-why');
    expect(out).toContain('lrow-act');
  });
  it('LedgerRow as a link wraps the whole row in an anchor', () => {
    expect(html(h(LedgerRow, { tone: 'go', title: 'Done', href: '#/x' }))).toMatch(/<li class="lrow-li"><a class="lrow"[^>]*href="#\/x"/);
  });
  it('LedgerRow as a button keeps type=button and aria-current', () => {
    const out = html(h(LedgerRow, { title: 'Pick', onSelect: () => {}, current: true }));
    expect(out).toContain('type="button"');
    expect(out).toContain('aria-current="true"');
  });
  it('StatusTag always prints the word beside an icon; StatusSpine is decorative', () => {
    const out = html(h(StatusTag, { tone: 'warn', children: 'Tonight' }));
    expect(out).toContain('Tonight');
    expect(out).toContain('<svg');
    expect(html(h(StatusSpine, { tone: 'stop' }))).toContain('aria-hidden="true"');
  });
});

describe('numbers', () => {
  it('Kpi shows the value, and the unknown word instead of 0 for null', () => {
    expect(html(h(Kpi, { label: 'Short now', value: 42, sub: 'units', tone: 'stop' }))).toContain('>42<');
    const unknown = html(h(Kpi, { label: 'Covered', value: null, unknown: 'unknown' }));
    expect(unknown).toContain('unknown');
    expect(unknown).not.toMatch(/>0</);
  });
  it('a zero is a real value, not unknown', () => {
    expect(html(h(Kpi, { label: 'Holds', value: 0, unknown: 'unknown' }))).toContain('>0<');
  });
  it('Scoreboard groups KPIs', () => {
    expect(html(h(Scoreboard, { label: 'Tonight', children: h(Kpi, { label: 'a', value: 1 }) }))).toContain('role="group"');
  });
  it('Meter clamps and prints the value', () => {
    const out = html(h(Meter, { label: 'Reporting', value: 500, max: 383, valueText: '383 of 383' }));
    expect(out).toContain('width:100%');
    expect(out).toContain('383 of 383');
    expect(out).toContain('role="meter"');
    expect(html(h(Meter, { label: 'x', value: 5, max: 0 }))).toContain('width:0%');
    expect(html(h(Meter, { label: 'x', value: 1, max: 4, partial: true }))).toContain('meter-partial');
  });
  it('LevelBars lights bars up to the level', () => {
    expect(html(h(LevelBars, { level: 2 }))).toBe('<span class="levelbars" aria-hidden="true"><i class=""></i><i class=""></i><i class="off"></i></span>');
    expect(html(h(LevelBars, { level: 0 })).match(/off/g)?.length).toBe(3);
  });
  it('Num uses the numeral class', () => {
    expect(html(h(Num, { children: '6,606' }))).toBe('<span class="num">6,606</span>');
  });
});

describe('layout primitives', () => {
  it('SectionHeader renders the heading level and the count', () => {
    const out = html(h(SectionHeader, { title: 'Needs attention', count: 5, more: h('a', { href: '#/needs' }, 'See all') }));
    expect(out).toContain('<h2>Needs attention</h2>');
    expect(out).toContain('sechead-count');
    expect(html(h(SectionHeader, { title: 'x', level: 3 }))).toContain('<h3>');
  });
  it('Field wires label, hint and error to the control', () => {
    const out = html(h(Field, { label: 'Name', hint: 'As on the board', error: 'Required', required: true, children: (p) => h('input', p) }));
    const id = /<label class="field-label" for="([^"]+)"/.exec(out)?.[1];
    expect(id).toBeTruthy();
    expect(out).toContain(`id="${id}"`);
    expect(out).toContain('aria-invalid="true"');
    expect(out).toContain('aria-required="true"');
    expect(out).toContain(`aria-describedby="${id}-hint ${id}-err"`);
    expect(out).toContain('role="alert"');
  });
  it('Field without hint or error has no describedby', () => {
    expect(html(h(Field, { label: 'Name', children: (p) => h('input', p) }))).not.toContain('aria-describedby');
  });
  it('FilterTabs marks the current one with aria-pressed', () => {
    const out = html(h(FilterTabs<string>, { label: 'Filter', value: 'b', onChange: () => {}, items: [{ id: 'a', label: 'All', count: 3 }, { id: 'b', label: 'Wet' }] }));
    expect(out).toContain('aria-pressed="false"');
    expect(out).toContain('aria-pressed="true"');
    expect(out).toContain('tab-count');
  });
  it('DefList renders term and detail pairs', () => {
    expect(html(h(DefList, { items: [['Capacity', '120']] }))).toContain('<dt>Capacity</dt><dd>120</dd>');
  });
  it('HeatStrip prints the number in every cell and links when href is given', () => {
    const out = html(h(HeatStrip, { label: 'Districts', items: [{ id: 'n', name: 'North', value: 12, level: 3, href: '#/districts/n', sr: 'Severe' }, { id: 's', name: 'South', value: 0, level: 0 }] }));
    expect(out).toContain('data-h="3"');
    expect(out).toContain('href="#/districts/n"');
    expect(out).toContain('>12<');
    expect(out).toContain('>0<');
    expect(out).toContain('Severe');
  });
});
