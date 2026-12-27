// Run with: npx tsx --test backend/scraper/parsers/event.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseEventDetail } from './event.js';

function player(id: string, name: string, rating: string) {
  return `<li class="Header PlayerBorder"><a href="Player.php?PlayerID=${id}">${name}</a></li>
<li class="RatingBorder">Rating Change ${rating}±40 + 5 = ${Number(rating) + 5}±38</li>
<li class="Gap"></li>`;
}

const page = (order: Array<[string, string, string]>) =>
  `<h1 class="CenteredHeading">Test<span class="Subheader">2026-01-01<br>x</span></h1>
<ul class="Detailed">${order.map(p => player(...p)).join('')}</ul>`;

const long: [string, string, string] = ['90001', 'Long, Id', '1800'];
const short: [string, string, string] = ['9000', 'Short, Id', '1200'];

for (const order of [[long, short], [short, long]]) {
  const html = page(order);
  test(`exact IDs resolve to their own player (${order[0][0]} first)`, () => {
    const a = parseEventDetail(html, '1', '9000') as { player: { name: string } };
    assert.equal(a.player.name, 'Short, Id');
    const b = parseEventDetail(html, '1', '90001') as { player: { name: string } };
    assert.equal(b.player.name, 'Long, Id');
  });
  test(`prefix of an ID is not found (${order[0][0]} first)`, () => {
    assert.ok('error' in parseEventDetail(html, '1', '900'));
  });
}
