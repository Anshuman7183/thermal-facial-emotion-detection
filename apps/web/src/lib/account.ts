import { askApi } from './api'

type OnWaking = () => void

interface NewCode {
  username: string
  recovery_code: string
}

/** The same limits as in services/api/app/accounts.py. */
export const SHORTEST_PASSWORD = 12
export const LONGEST_PASSWORD = 128

/** The username, or null when nobody is signed in. */
export async function whoIsSignedIn(onWaking?: OnWaking): Promise<string | null> {
  const answer = await askApi<{ username: string | null }>('GET', '/account', undefined, onWaking)
  return answer.username
}

export async function signIn(username: string, password: string, onWaking?: OnWaking) {
  await askApi('POST', '/account/sign-in', { username, password }, onWaking)
}

export async function signOut(onWaking?: OnWaking) {
  await askApi('POST', '/account/sign-out', {}, onWaking)
}

/** These three set a password, and give a new recovery code that is shown once. */
export async function signUp(username: string, password: string, onWaking?: OnWaking) {
  const answer = await askApi<NewCode>('POST', '/account', { username, password }, onWaking)
  return answer.recovery_code
}

export async function recover(
  username: string,
  code: string,
  newPassword: string,
  onWaking?: OnWaking,
) {
  const form = { username, recovery_code: code, new_password: newPassword }
  return (await askApi<NewCode>('POST', '/account/recover', form, onWaking)).recovery_code
}

export async function changePassword(password: string, newPassword: string, onWaking?: OnWaking) {
  const form = { password, new_password: newPassword }
  return (await askApi<NewCode>('POST', '/account/password', form, onWaking)).recovery_code
}

export async function deleteAccount(password: string, onWaking?: OnWaking) {
  await askApi('POST', '/account/delete', { password }, onWaking)
}
