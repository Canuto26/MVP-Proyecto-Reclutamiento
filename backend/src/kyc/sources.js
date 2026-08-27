import { consultStub } from './sources.stub.js'

export async function consultExternalSources({ wantLinkedin, wantGithub, linkedinUrl, githubUrl }) {
  const linkedin = wantLinkedin
    ? consultStub('linkedin', linkedinUrl)
    : { status: 'not_requested' }
  const github = wantGithub ? consultStub('github', githubUrl) : { status: 'not_requested' }

  const requested = [linkedin, github].filter((item) => item.status !== 'not_requested')
  const failed = requested.filter((item) => item.status === 'unavailable')
  const succeeded = requested.filter((item) => item.status === 'ok')
  const allFailed = requested.length > 0 && failed.length === requested.length
  const fallbackSuggested = failed.length > 0

  return {
    linkedin,
    github,
    allFailed,
    fallbackSuggested,
    anyOk: succeeded.length > 0,
  }
}

export function publicConsultation(payload) {
  if (!payload || typeof payload !== 'object') return null
  return {
    linkedin: payload.linkedin?.status || 'not_requested',
    github: payload.github?.status || 'not_requested',
    fallbackSuggested: Boolean(payload.fallbackSuggested),
    externalUnavailable: Boolean(payload.externalUnavailable),
  }
}
