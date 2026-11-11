import { describe, it, expect } from 'vitest';
import { orderPeopleByCompany } from './pipelineOrder';

const row = (id: string, company: string) => ({ id, company });

describe('orderPeopleByCompany', () => {
  it('lists people in the same company order as the Company tab, keeping each company together', () => {
    const companies = [row('c1', 'Padda Institute'), row('c2', 'HFG Trust'), row('c3', 'M&A Science')];
    const people = [
      row('p1', 'M&A Science'),
      row('p2', 'Ryonet'),
      row('p3', 'HFG Trust'),
      row('p4', 'm&a science '),
    ];
    expect(orderPeopleByCompany(people, companies).map((p) => p.id)).toEqual(['p3', 'p1', 'p4', 'p2']);
  });

  it('keeps people of companies not in the list at the end, in their original order', () => {
    const people = [row('p1', 'Zeta'), row('p2', 'Alpha')];
    expect(orderPeopleByCompany(people, [row('c1', 'Other')]).map((p) => p.id)).toEqual(['p1', 'p2']);
  });
});
