import { test } from 'node:test';
import assert from 'node:assert/strict';
import { displayName } from './display-name.ts';
import { en } from './en.ts';

test('treats missing, empty and blank names as no name', () => {
  for (const name of [undefined, null, '', '   ']) assert.equal(displayName(name), null);
  assert.equal(displayName('  Ada Obi '), 'Ada Obi');
});

test('home greeting uses the first name, or "Welcome!" without one', () => {
  assert.equal(en.customerHome.greeting('Ada Obi'), 'Hello, Ada');
  assert.equal(en.customerHome.greeting(null), 'Welcome!');
  assert.equal(en.customerHome.greeting('  '), 'Welcome!');
});

test('vendor welcome has no stray comma without a name', () => {
  assert.equal(en.dashboard.vendorWelcome('Mama Put'), 'Welcome, Mama Put');
  assert.equal(en.dashboard.vendorWelcome(null), 'Welcome');
  assert.equal(en.dashboard.vendorWelcome(''), 'Welcome');
});
