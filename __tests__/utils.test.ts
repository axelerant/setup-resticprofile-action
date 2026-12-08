/**
 * Unit tests for src/utils.ts
 */
import { jest } from '@jest/globals'
import * as core from '../__fixtures__/core.js'

const mockFs = {
  existsSync: jest.fn<(path: string) => boolean>(),
  mkdirSync: jest.fn(),
  renameSync: jest.fn<(from: string, to: string) => void>(),
  copyFileSync: jest.fn<(from: string, to: string) => void>(),
  unlinkSync: jest.fn<(path: string) => void>()
}

jest.unstable_mockModule('@actions/core', () => core)
// Keep the real fs for the toolkit modules utils.ts imports; override only
// what moveFile uses
const realFs = await import('fs')
jest.unstable_mockModule('fs', () => ({
  ...realFs,
  default: { ...realFs, ...mockFs },
  ...mockFs
}))

const { moveFile } = await import('../src/utils.js')

function errnoError(code: string): NodeJS.ErrnoException {
  const error: NodeJS.ErrnoException = new Error(code)
  error.code = code
  return error
}

describe('moveFile', () => {
  beforeEach(() => {
    mockFs.existsSync.mockReturnValue(true)
  })

  afterEach(() => {
    jest.resetAllMocks()
  })

  it('renames the file when source and destination share a filesystem', () => {
    moveFile('/tmp/a', '/usr/local/bin/a')

    expect(mockFs.renameSync).toHaveBeenCalledWith('/tmp/a', '/usr/local/bin/a')
    expect(mockFs.copyFileSync).not.toHaveBeenCalled()
  })

  it('copies and deletes the source when rename crosses filesystems', () => {
    mockFs.renameSync.mockImplementation(() => {
      throw errnoError('EXDEV')
    })

    moveFile('/tmp/a', '/usr/local/bin/a')

    expect(mockFs.copyFileSync).toHaveBeenCalledWith(
      '/tmp/a',
      '/usr/local/bin/a'
    )
    expect(mockFs.unlinkSync).toHaveBeenCalledWith('/tmp/a')
  })

  it('rethrows other rename errors', () => {
    mockFs.renameSync.mockImplementation(() => {
      throw errnoError('EACCES')
    })

    expect(() => moveFile('/tmp/a', '/usr/local/bin/a')).toThrow('EACCES')
    expect(mockFs.copyFileSync).not.toHaveBeenCalled()
  })
})
