import { publicMediaUrl, storedMediaFilename } from '../common/media-url';

export function avatarPrefix(userId: string) {
  return `avatars/${Buffer.from(userId).toString('base64url')}`;
}

function avatarPath(file: string) {
  return '/api/users/me/avatar/' + file;
}

export function avatarUrl(file: string) {
  return publicMediaUrl(avatarPath(file));
}

export function avatarFile(image: string | null | undefined) {
  const name = storedMediaFilename(image, avatarPath);
  return name && /\.(jpg|png|webp|gif)$/.test(name) ? name : null;
}

export function avatarImageUrl(image: string | null | undefined) {
  const filename = avatarFile(image);
  return filename ? avatarUrl(filename) : image;
}

export function reviewAvatarUrl(reviewId: number, image: string | null) {
  return avatarFile(image)
    ? publicMediaUrl('/api/reviews/' + reviewId + '/avatar')
    : null;
}
