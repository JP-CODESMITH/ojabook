import { describe, expect, test } from 'bun:test'
import {
  allocatePayment,
  groupDebts,
  naira,
  owed,
  parseBackup,
  receivedEvents,
  summarize,
  toCsv,
  type Rec,
} from '../src/lib/ledger'

function sale(over: Partial<Rec> = {}): Rec {
  return {
    id: 's1',
    type: 'sale',
    date: '2026-03-10',
    item: 'Rice',
    amount: 10000,
    paid: 10000,
    ...over,
  }
}

function expense(over: Partial<Rec> = {}): Rec {
  return {
    id: 'e1',
    type: 'exp',
    date: '2026-03-10',
    item: 'Transport',
    amount: 2000,
    paid: 2000,
    cat: 'Transport',
    ...over,
  }
}

describe('receivedEvents', () => {
  test('splits part-paid sale across sale date and later payment date', () => {
    const rec = sale({
      amount: 10000,
      paid: 7000,
      payments: [{ date: '2026-03-20', amount: 4000 }],
    })
    expect(receivedEvents(rec)).toEqual([
      { date: '2026-03-20', amount: 4000 },
      { date: '2026-03-10', amount: 3000 },
    ])
  })

  test('caps payments at total paid and ignores expenses', () => {
    const rec = sale({
      amount: 5000,
      paid: 4000,
      payments: [
        { date: '2026-03-12', amount: 3000 },
        { date: '2026-03-15', amount: 5000 },
      ],
    })
    expect(receivedEvents(rec)).toEqual([
      { date: '2026-03-12', amount: 3000 },
      { date: '2026-03-15', amount: 1000 },
    ])
    expect(receivedEvents(expense())).toEqual([])
  })
})

describe('summarize', () => {
  test('profit is cash collected minus expenses, not billed sales', () => {
    const recs = [
      sale({ id: 'a', date: '2026-03-10', amount: 10000, paid: 4000 }),
      expense({ id: 'b', date: '2026-03-10', amount: 1500 }),
    ]
    const s = summarize(recs, 'all')
    expect(s.sales).toBe(10000)
    expect(s.collected).toBe(4000)
    expect(s.expenses).toBe(1500)
    expect(s.profit).toBe(2500)
    expect(s.owed).toBe(6000)
  })

  test('counts a later debt payment on the day it was received', () => {
    const recs = [
      sale({
        id: 'a',
        date: '2026-01-05',
        amount: 8000,
        paid: 8000,
        payments: [{ date: '2026-03-11', amount: 8000 }],
      }),
    ]
    expect(summarize(recs, 'today').collected).toBe(0)
    expect(summarize(recs, 'all').collected).toBe(8000)
  })
})

describe('allocatePayment', () => {
  test('pays oldest debt first and records payment on today', () => {
    const recs = [
      sale({ id: 'new', cust: 'Ada', date: '2026-02-01', amount: 5000, paid: 0 }),
      sale({ id: 'old', cust: 'Ada', date: '2026-01-01', amount: 3000, paid: 0 }),
      sale({ id: 'other', cust: 'Bola', date: '2026-01-01', amount: 4000, paid: 0 }),
    ]
    const next = allocatePayment(recs, 'Ada', 4000)
    expect(owed(next.find((r) => r.id === 'old')!)).toBe(0)
    expect(owed(next.find((r) => r.id === 'new')!)).toBe(4000)
    expect(owed(next.find((r) => r.id === 'other')!)).toBe(4000)
    expect(next.find((r) => r.id === 'old')!.payments).toHaveLength(1)
  })
})

describe('groupDebts', () => {
  test('sums outstanding debt per customer, largest first', () => {
    const recs = [
      sale({ id: '1', cust: 'Ada', amount: 5000, paid: 1000 }),
      sale({ id: '2', cust: 'Ada', amount: 2000, paid: 0 }),
      sale({ id: '3', cust: 'Bola', amount: 9000, paid: 0 }),
      sale({ id: '4', amount: 3000, paid: 3000 }),
    ]
    const groups = groupDebts(recs)
    expect(groups.map((g) => [g.name, g.total])).toEqual([
      ['Bola', 9000],
      ['Ada', 6000],
    ])
  })

  test('groups unpaid sales without a customer under Unnamed', () => {
    expect(groupDebts([sale({ paid: 0 })]).map((g) => g.name)).toEqual([
      'Unnamed',
    ])
  })
})

describe('backup contract', () => {
  test('parseBackup accepts the web shape and normalises bad records', () => {
    const parsed = parseBackup(
      JSON.stringify({
        biz: 'Ada Foods',
        recs: [
          { type: 'sale', amount: '1500', item: 'Bread', date: '2026-03-01', paid: 500 },
          { type: 'bogus', amount: 10 },
        ],
      }),
    )
    expect(parsed.biz).toBe('Ada Foods')
    expect(parsed.recs).toHaveLength(1)
    expect(parsed.recs[0]).toMatchObject({
      type: 'sale',
      amount: 1500,
      paid: 500,
      item: 'Bread',
    })
  })

  test('parseBackup rejects files that are not an Ojabook backup', () => {
    expect(() => parseBackup('{"hello":1}')).toThrow()
    expect(() => parseBackup('not json')).toThrow()
  })

  test('toCsv escapes quotes and commas', () => {
    const csv = toCsv([sale({ item: 'Bag "big", rice', cust: 'Ada, W.' })])
    expect(csv.split('\n')[0]).toBe(
      'Date,Type,Item,Amount,Paid,Owed,Customer,Category',
    )
    expect(csv.split('\n')[1]).toBe(
      '2026-03-10,Sale,"Bag ""big"", rice",10000,10000,0,"Ada, W.",""',
    )
  })
})

describe('formatting', () => {
  test('naira uses the naira sign and a leading minus for negatives', () => {
    expect(naira(1234)).toBe('\u20a61,234')
    expect(naira(-50)).toBe('-\u20a650')
  })
})
