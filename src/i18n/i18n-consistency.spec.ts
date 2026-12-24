// Every language's messages.json is found by glob, so a new one is checked as soon as its file
// exists. The generated 'pseudo' locale has no messages.json and is not covered: its keys come
// from English by construction.
import { describe, expect, it } from 'vitest'
import english from './en/messages.json'
import context from './context.json'

const translations = import.meta.glob<Record<string, string>>('./*/messages.json', {
  eager: true,
  import: 'default',
})

function placeholdersOf(message: string): string[] {
  return [...new Set(message.match(/\{\w+\}/g))].sort()
}

describe('context.json (R-L2)', () => {
  it('has an entry for every English message', () => {
    expect(Object.keys(english).filter((key) => !(key in context))).toEqual([])
  })

  it('has no entry without an English message', () => {
    expect(Object.keys(context).filter((key) => !(key in english))).toEqual([])
  })

  it('has a note for every message that names each of its placeholders', () => {
    const notes: Record<string, string> = context
    const broken = Object.entries(english)
      .filter(([key]) => key in notes)
      .filter(
        ([key, message]) =>
          notes[key]!.trim() === '' ||
          placeholdersOf(message).some((placeholder) => !notes[key]!.includes(placeholder)),
      )
      .map(([key]) => key)

    expect(broken).toEqual([])
  })
})

// t() throws on a missing message or an unknown placeholder, which would blank the page.
describe.each(Object.entries(translations))('%s', (_file, messages) => {
  it('has exactly the keys English has', () => {
    expect(Object.keys(messages).sort()).toEqual(Object.keys(english).sort())
  })

  it('has no empty message, and the same placeholders as English in each', () => {
    const broken = Object.entries(english)
      .filter(([key]) => key in messages)
      .filter(
        ([key, message]) =>
          messages[key]!.trim() === '' ||
          placeholdersOf(messages[key]!).join() !== placeholdersOf(message).join(),
      )
      .map(([key]) => key)

    expect(broken).toEqual([])
  })
})
