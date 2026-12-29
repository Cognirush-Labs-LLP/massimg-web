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

const pages = import.meta.glob<string>('/content/*/*.md', {
  eager: true,
  query: '?raw',
  import: 'default',
})

/** Every message and page line of a language, by where it is. */
function textsOf(code: string): Record<string, string> {
  return {
    ...translations[`./${code}/messages.json`],
    ...Object.fromEntries(
      Object.entries(pages)
        .filter(([file]) => file.startsWith(`/content/${code}/`))
        .flatMap(([file, text]) =>
          text.split('\n').map((line, index) => [`${file}:${index + 1}`, line]),
        ),
    ),
  }
}

describe.each(['ru', 'fr', 'de', 'pt-BR', 'es'])('%s', (code) => {
  it('has a non-breaking space between a number and its unit', () => {
    const broken = Object.entries(textsOf(code))
      .filter(([, text]) =>
        /[\d}] (KB|MB|GB|Мп|млн|Mpx|millions|мегапиксел|mégapixels|Megapixel|Millionen|megapixels|milhões|megapíxeles|millones)/.test(
          text,
        ),
      )
      .map(([place]) => place)

    expect(broken).toEqual([])
  })
})

describe('Spanish', () => {
  it('has a non-breaking space before %', () => {
    const broken = Object.entries(textsOf('es'))
      .filter(([, text]) => /[^\u00a0]%/.test(text))
      .map(([place]) => place)

    expect(broken).toEqual([])
  })
})

// French puts a space before : ; ! ? % and inside « », and the line may break at an ordinary one,
// which leaves the mark alone on the next line. The two spaces look the same in an editor.
describe('French', () => {
  it('has a non-breaking space wherever a mark must stay with its word', () => {
    const broken = Object.entries(textsOf('fr'))
      .filter(([, text]) => / [:;!?%»]|« |[^\s\u00a0][;!?%»]|«[^\u00a0]/.test(text))
      .map(([place]) => place)

    expect(broken).toEqual([])
  })
})

describe('German', () => {
  it('has a non-breaking space before % and inside z. B.', () => {
    const broken = Object.entries(textsOf('de'))
      .filter(([, text]) => /[^\u00a0]%|z\.[^\u00a0]?B\./.test(text))
      .map(([place]) => place)

    expect(broken).toEqual([])
  })

  // The closing mark looks like an English opening one, so ” or " is easy to type instead.
  it('closes every „ with “', () => {
    const broken = Object.entries(textsOf('de'))
      .filter(([, text]) => /["”]/.test(text) || !/^[^„“]*(„[^„“]*“[^„“]*)*$/.test(text))
      .map(([place]) => place)

    expect(broken).toEqual([])
  })
})
