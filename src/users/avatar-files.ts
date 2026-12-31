import { resolve } from 'node:path';
import { validFileName } from '../common/upload-files';

const root = resolve(process.env.AVATAR_DIR || 'uploads/avatars');

export function avatarDirectory(userId: string) {
  return resolve(root, Buffer.from(userId).toString('base64url'));
}

function publicUrl(path: string) {
  return new URL(
    path,
    process.env.API_PUBLIC_URL ||
      process.env.BETTER_AUTH_URL ||
      'http://localhost:3000',
  ).href;
}

export function avatarUrl(file: string) {
  return publicUrl('/api/users/me/avatar/' + file);
}

export function avatarFile(image: string | null) {
  const name = image?.split('/').pop();
  return name &&
    validFileName(name) &&
    /\.(jpg|png|webp|gif)$/.test(name) &&
    image === avatarUrl(name)
    ? name
    : null;
}

export function reviewAvatarUrl(reviewId: number, image: string | null) {
  return avatarFile(image)
    ? publicUrl('/api/reviews/' + reviewId + '/avatar')
    : null;
}
