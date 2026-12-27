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

// French puts a space before : ; ! ? % and inside « », and the line may break at an ordinary one,
// which leaves the mark alone on the next line. The two spaces look the same in an editor.
describe('French', () => {
  const pages = import.meta.glob<string>('/content/fr/*.md', {
    eager: true,
    query: '?raw',
    import: 'default',
  })

  it('has a non-breaking space wherever a mark must stay with its word', () => {
    const texts = {
      ...translations['./fr/messages.json'],
      ...Object.fromEntries(
        Object.entries(pages).flatMap(([file, text]) =>
          text.split('\n').map((line, index) => [`${file}:${index + 1}`, line]),
        ),
      ),
    }
    const broken = Object.entries(texts)
      .filter(([, text]) => / [:;!?%»]|« |[^\s\u00a0][;!?%»]|«[^\u00a0]/.test(text))
      .map(([place]) => place)

    expect(broken).toEqual([])
  })
})
